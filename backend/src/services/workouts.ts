import type { DatabaseSync } from 'node:sqlite';
import { computeProgress, sumXp } from '../../../shared/gamification/progress.ts';
import type { CompletionSummary, ExerciseSession, SetType, User, Workout, WorkoutListItem, WorkoutSet } from '../../../shared/types.ts';
import { countPerformedSets, getPerformedExercises, getPerformedSets, newId } from '../../../shared/workout.ts';
import { transaction } from '../database/database.ts';
import {
  HttpError, readArray, readBoolean, readChoice, readDate, readNumber, readObject, readOptional, readText, type Input,
} from '../validation.ts';
import { recalculateProgress } from './progress.ts';
import { loadWorkouts, MAX_ACTIVE_SECONDS, replaceExercises, secondsBetween, type EntryInput } from './workoutStore.ts';

const SET_TYPES: readonly SetType[] = ['normal', 'warmup'];

const now = (): string => new Date().toISOString();

export const getWorkout = (db: DatabaseSync, userId: string, workoutId: string): Workout => {
  const workout = loadWorkouts(db, userId).find(({ id }) => id === workoutId);
  if (!workout) throw new HttpError(404, 'Workout nicht gefunden.');
  return workout;
};

export const getOpenWorkout = (db: DatabaseSync, userId: string): Workout | null =>
  loadWorkouts(db, userId).find(({ status }) => status !== 'completed') ?? null;

export const listCompletedWorkouts = (db: DatabaseSync, userId: string): WorkoutListItem[] => {
  const workouts = loadWorkouts(db, userId);
  const { records } = computeProgress(workouts);
  return workouts
    .filter(({ status }) => status === 'completed')
    .map((workout) => ({
      id: workout.id,
      title: workout.title,
      startedAt: workout.startedAt,
      activeSeconds: workout.activeSeconds,
      exerciseIds: getPerformedExercises(workout).map(({ exerciseId }) => exerciseId),
      setCount: countPerformedSets(workout),
      recordCount: records.filter(({ workoutId }) => workoutId === workout.id).length,
    }));
};

/** Bisherige Einheiten einer Übung, die neueste zuerst. */
export const listExerciseSessions = (db: DatabaseSync, userId: string, exerciseId: string): ExerciseSession[] =>
  loadWorkouts(db, userId)
    .filter(({ status }) => status === 'completed')
    .flatMap((workout) => {
      const entry = workout.exercises.find((exercise) => exercise.exerciseId === exerciseId);
      const sets = entry ? getPerformedSets(entry) : [];
      return sets.length > 0 ? [{ workoutId: workout.id, startedAt: workout.startedAt, sets }] : [];
    });

const rejectSecondOpenWorkout = (db: DatabaseSync, userId: string): void => {
  if (getOpenWorkout(db, userId)) {
    throw new HttpError(409, 'Es gibt bereits ein offenes Workout. Beende oder verwirf es zuerst.');
  }
};

export const startWorkout = (db: DatabaseSync, user: User, input: Input): Workout => {
  const title = readText(input.title, 'Workout-Name', { max: 60 }) || 'Workout';
  rejectSecondOpenWorkout(db, user.id);
  const id = newId();
  const startedAt = now();
  db.prepare(
    `INSERT INTO workouts (id, user_id, title, status, started_at, running_since, heartbeat_at, weekly_goal, revision)
     VALUES (?, ?, ?, 'active', ?, ?, ?, ?, ?)`
  ).run(id, user.id, title, startedAt, startedAt, startedAt, user.weeklyGoal, newId());
  return getWorkout(db, user.id, id);
};

const readSet = (value: unknown): WorkoutSet => {
  const set = readObject(value, 'Satz');
  return {
    id: readText(set.id, 'Satz-ID', { required: true }),
    setType: readChoice(set.setType, SET_TYPES, 'Satztyp'),
    weightKg: readOptional(set.weightKg, (weight) => readNumber(weight, 'Gewicht', 1000)),
    reps: readOptional(set.reps, (reps) => readNumber(reps, 'Wiederholungen', 1000, { integer: true })),
    durationSeconds: readOptional(set.durationSeconds, (duration) =>
      readNumber(duration, 'Dauer', MAX_ACTIVE_SECONDS, { integer: true })
    ),
    distanceKm: readOptional(set.distanceKm, (distance) => readNumber(distance, 'Distanz', 1000)),
    completed: readBoolean(set.completed, 'Satzstatus'),
    notes: readText(set.notes, 'Notiz', { max: 300 }),
  };
};

const readEntries = (value: unknown): EntryInput[] =>
  readArray(value, 'Übungen').map((item) => {
    const entry = readObject(item, 'Übung');
    return {
      id: readText(entry.id, 'ID', { required: true }),
      exerciseId: readText(entry.exerciseId, 'Übung', { required: true }),
      sets: readArray(entry.sets, 'Sätze').map(readSet),
    };
  });

/**
 * Speichert Name, Übungen und Sätze; bei abgeschlossenen Workouts auch Startzeit und Dauer.
 * `knownRevisions` nennt die Stände, auf denen die Eingabe beruht. Hat ein anderes Gerät
 * inzwischen gespeichert, wird abgelehnt statt überschrieben.
 */
export const saveWorkout = (db: DatabaseSync, userId: string, workoutId: string, input: Input): Workout => {
  const title = readText(input.title, 'Workout-Name', { max: 60 }) || 'Workout';
  const entries = readEntries(input.exercises);
  const revision = readText(input.revision, 'Version', { required: true });
  const knownRevisions = readArray(input.knownRevisions, 'Version');

  return transaction(db, () => {
    const workout = getWorkout(db, userId, workoutId);
    const isStatusOutdated = (input.status === 'completed') !== (workout.status === 'completed');
    if (isStatusOutdated || !knownRevisions.includes(workout.revision)) {
      throw new HttpError(409, 'Das Workout wurde auf einem anderen Gerät geändert. Der aktuelle Stand wurde geladen.');
    }
    db.prepare('UPDATE workouts SET title = ?, revision = ? WHERE id = ?').run(title, revision, workoutId);
    replaceExercises(db, workoutId, entries);

    if (workout.status === 'completed') {
      const startedAt = readDate(input.startedAt, 'Datum');
      const activeSeconds = readNumber(input.activeSeconds, 'Trainingsdauer', MAX_ACTIVE_SECONDS, { integer: true });
      if (startedAt !== workout.startedAt || activeSeconds !== workout.activeSeconds) {
        const endedAt = new Date(Date.parse(startedAt) + activeSeconds * 1000).toISOString();
        db.prepare('UPDATE workouts SET started_at = ?, ended_at = ?, active_seconds = ? WHERE id = ?')
          .run(startedAt, endedAt, activeSeconds, workoutId);
      }
      recalculateProgress(db, userId);
    }
    return getWorkout(db, userId, workoutId);
  });
};

const requireOpen = (workout: Workout): void => {
  if (workout.status === 'completed') throw new HttpError(409, 'Dieses Workout ist bereits abgeschlossen.');
};

export const pauseWorkout = (db: DatabaseSync, userId: string, workoutId: string): Workout => {
  const workout = getWorkout(db, userId, workoutId);
  requireOpen(workout);
  db.prepare(`UPDATE workouts SET status = 'paused', active_seconds = ?, running_since = NULL WHERE id = ?`)
    .run(workout.activeSeconds, workoutId);
  return getWorkout(db, userId, workoutId);
};

const RESUME = `UPDATE workouts SET status = 'active', ended_at = NULL, running_since = ?, heartbeat_at = ? WHERE id = ?`;

export const resumeWorkout = (db: DatabaseSync, userId: string, workoutId: string): Workout => {
  const workout = getWorkout(db, userId, workoutId);
  requireOpen(workout);
  if (workout.status === 'paused') db.prepare(RESUME).run(now(), now(), workoutId);
  return getWorkout(db, userId, workoutId);
};

/** Setzt ein abgeschlossenes Workout fort. Die Zeit seit dem Abschluss zählt nicht als Training. */
export const reopenWorkout = (db: DatabaseSync, userId: string, workoutId: string): Workout =>
  transaction(db, () => {
    const workout = getWorkout(db, userId, workoutId);
    if (workout.status !== 'completed') return workout;
    rejectSecondOpenWorkout(db, userId);
    db.prepare(RESUME).run(now(), now(), workoutId);
    recalculateProgress(db, userId);
    return getWorkout(db, userId, workoutId);
  });

export const completeWorkout = (db: DatabaseSync, userId: string, workoutId: string): CompletionSummary =>
  transaction(db, () => {
    const workout = getWorkout(db, userId, workoutId);
    requireOpen(workout);
    if (countPerformedSets(workout) === 0) {
      throw new HttpError(422, 'Es ist noch kein Satz abgehakt. Erfasse einen Satz oder verwirf das Workout.');
    }
    const before = computeProgress(loadWorkouts(db, userId));
    db.prepare(
      `UPDATE workouts SET status = 'completed', ended_at = ?, active_seconds = ?, running_since = NULL WHERE id = ?`
    ).run(now(), workout.activeSeconds, workoutId);
    const after = recalculateProgress(db, userId);

    const knownBadges = new Set(before.badges.map(({ badgeId }) => badgeId));
    return {
      exerciseCount: getPerformedExercises(workout).length,
      setCount: countPerformedSets(workout),
      activeSeconds: workout.activeSeconds,
      records: after.records.filter((record) => record.workoutId === workoutId),
      xpEvents: after.xpEvents.filter((event) => event.workoutId === workoutId),
      xpBefore: sumXp(before.xpEvents),
      xpAfter: sumXp(after.xpEvents),
      newBadgeIds: after.badges.map(({ badgeId }) => badgeId).filter((id) => !knownBadges.has(id)),
    };
  });

/** Verwirft ein offenes oder löscht ein abgeschlossenes Workout. */
export const deleteWorkout = (db: DatabaseSync, userId: string, workoutId: string): void =>
  transaction(db, () => {
    getWorkout(db, userId, workoutId);
    db.prepare('DELETE FROM workouts WHERE id = ?').run(workoutId);
    recalculateProgress(db, userId);
  });

export const writeHeartbeat = (db: DatabaseSync): void => {
  db.prepare(`UPDATE workouts SET heartbeat_at = ? WHERE status = 'active'`).run(now());
};

/** Nach einem Neustart: Zeit bis zum letzten Lebenszeichen verbuchen und das Workout pausieren. */
export const pauseInterruptedWorkouts = (db: DatabaseSync): void => {
  const rows = db
    .prepare(`SELECT id, active_seconds, running_since, heartbeat_at FROM workouts WHERE status = 'active'`)
    .all() as { id: string; active_seconds: number; running_since: string; heartbeat_at: string }[];
  const pause = db.prepare(`UPDATE workouts SET status = 'paused', active_seconds = ?, running_since = NULL WHERE id = ?`);
  for (const row of rows) pause.run(row.active_seconds + secondsBetween(row.running_since, row.heartbeat_at), row.id);
};

/**
 * Der Raspberry Pi hat keine eigene Uhr und stellt sie oft erst nach dem Start übers Netz.
 * Springt die Systemzeit, werden alle seit `since` geschriebenen Zeiten mitverschoben.
 */
export const shiftWorkoutTimes = (db: DatabaseSync, jumpMs: number, since: string): void =>
  transaction(db, () => {
    const shift = (time: string | null) =>
      time !== null && time >= since ? new Date(Date.parse(time) + jumpMs).toISOString() : time;
    const rows = db
      .prepare('SELECT id, user_id, started_at, ended_at, running_since FROM workouts WHERE max(started_at, ifnull(ended_at, \'\'), ifnull(running_since, \'\')) >= ?')
      .all(since) as { id: string; user_id: string; started_at: string; ended_at: string | null; running_since: string | null }[];
    const update = db.prepare('UPDATE workouts SET started_at = ?, ended_at = ?, running_since = ? WHERE id = ?');
    for (const row of rows) update.run(shift(row.started_at), shift(row.ended_at), shift(row.running_since), row.id);
    for (const userId of new Set(rows.map((row) => row.user_id))) recalculateProgress(db, userId);
  });
