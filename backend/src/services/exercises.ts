import type { DatabaseSync } from 'node:sqlite';
import type { Exercise, ExerciseType } from '../../../shared/types.ts';
import { newId } from '../../../shared/workout.ts';
import { IMAGE_NAME } from './exerciseImages.ts';
import { HttpError, isUniqueViolation, readBoolean, readChoice, readText, type Input } from '../validation.ts';

const EXERCISE_TYPES: readonly ExerciseType[] = ['strength', 'bodyweight', 'cardio'];
const EXERCISE_COLUMNS = 'id, name, muscle_group AS muscleGroup, equipment, type, notes, image, is_active AS isActive';

const toExercise = (row: Record<string, unknown>): Exercise =>
  ({ ...row, isActive: row.isActive === 1 }) as unknown as Exercise;

export const listExercises = (db: DatabaseSync): Exercise[] =>
  db.prepare(`SELECT ${EXERCISE_COLUMNS} FROM exercises ORDER BY name COLLATE NOCASE`).all().map(toExercise);

export const getExercise = (db: DatabaseSync, id: string): Exercise => {
  const row = db.prepare(`SELECT ${EXERCISE_COLUMNS} FROM exercises WHERE id = ?`).get(id);
  if (!row) throw new HttpError(404, 'Übung nicht gefunden.');
  return toExercise(row);
};

export const saveExercise = (db: DatabaseSync, id: string | null, input: Input): Exercise => {
  const existing = id === null ? null : getExercise(db, id);
  const exercise: Exercise = {
    id: id ?? newId(),
    name: readText(input.name, 'Name', { max: 60, required: true }),
    muscleGroup: readText(input.muscleGroup, 'Muskelgruppe', { max: 40, required: true }),
    equipment: readText(input.equipment, 'Equipment', { max: 40, required: true }),
    type: readChoice(input.type, EXERCISE_TYPES, 'Übungstyp'),
    notes: readText(input.notes, 'Notiz', { max: 500 }),
    image: readText(input.image, 'Bild'),
    isActive: readBoolean(input.isActive, 'Status'),
  };
  if (exercise.image && !IMAGE_NAME.test(exercise.image)) throw new HttpError(400, 'Ungültiger Wert: Bild.');
  // Sonst würden vergangene Sätze plötzlich anders gelesen, z. B. Kilogramm als Cardio.
  const isTypeChanged = existing !== null && existing.type !== exercise.type;
  if (isTypeChanged && db.prepare('SELECT 1 FROM workout_exercises WHERE exercise_id = ?').get(exercise.id)) {
    throw new HttpError(409, 'Der Übungstyp lässt sich nicht mehr ändern, weil es bereits Trainingsdaten gibt.');
  }
  try {
    db.prepare(
      `INSERT INTO exercises (id, name, muscle_group, equipment, type, notes, image, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, muscle_group = excluded.muscle_group,
         equipment = excluded.equipment, type = excluded.type, notes = excluded.notes,
         image = excluded.image, is_active = excluded.is_active`
    ).run(
      exercise.id, exercise.name, exercise.muscleGroup, exercise.equipment, exercise.type, exercise.notes, exercise.image,
      Number(exercise.isActive)
    );
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, 'Eine Übung mit diesem Namen existiert bereits.');
    throw error;
  }
  return exercise;
};
