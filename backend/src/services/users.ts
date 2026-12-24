import type { DatabaseSync } from 'node:sqlite';
import type { HomeUser, User, WorkoutStatus } from '../../../shared/types.ts';
import { newId } from '../../../shared/workout.ts';
import { HttpError, isUniqueViolation, readNumber, readOptional, readText, type Input } from '../validation.ts';
import { getBadges } from './progress.ts';

const USER_COLUMNS = 'id, name, color, weekly_goal AS weeklyGoal, created_at AS createdAt';

const readUserInput = (input: Input) => {
  const color = readText(input.color, 'Farbe');
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new HttpError(400, 'Ungültiger Wert: Farbe.');
  return {
    name: readText(input.name, 'Name', { max: 24, required: true }),
    color,
    weeklyGoal: readOptional(input.weeklyGoal, (goal) => readNumber(goal, 'Wochenziel', 7, { integer: true, min: 1 })),
  };
};

const rejectDuplicateName = <T>(run: () => T): T => {
  try {
    return run();
  } catch (error) {
    if (isUniqueViolation(error)) throw new HttpError(409, 'Dieser Name ist bereits vergeben.');
    throw error;
  }
};

export const getUser = (db: DatabaseSync, id: string): User => {
  const user = db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id);
  if (!user) throw new HttpError(404, 'Benutzer nicht gefunden.');
  return user as unknown as User;
};

export const createUser = (db: DatabaseSync, input: Input): User => {
  const { name, color, weeklyGoal } = readUserInput(input);
  const id = newId();
  rejectDuplicateName(() =>
    db
      .prepare('INSERT INTO users (id, name, color, weekly_goal, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, color, weeklyGoal, new Date().toISOString())
  );
  return getUser(db, id);
};

export const updateUser = (db: DatabaseSync, id: string, input: Input): User => {
  getUser(db, id);
  const { name, color, weeklyGoal } = readUserInput(input);
  rejectDuplicateName(() =>
    db.prepare('UPDATE users SET name = ?, color = ?, weekly_goal = ? WHERE id = ?').run(name, color, weeklyGoal, id)
  );
  return getUser(db, id);
};

export const listHomeUsers = (db: DatabaseSync): HomeUser[] => {
  const users = db
    .prepare(
      `SELECT ${USER_COLUMNS},
         (SELECT coalesce(sum(amount), 0) FROM xp_events WHERE user_id = users.id) AS xp,
         (SELECT count(*) FROM xp_events WHERE user_id = users.id AND type = 'workout') AS workoutCount
       FROM users ORDER BY created_at, id`
    )
    .all() as unknown as Omit<HomeUser, 'badges' | 'openWorkout'>[];
  const selectOpenWorkout = db.prepare(
    `SELECT title, status, started_at AS startedAt FROM workouts WHERE user_id = ? AND status <> 'completed'`
  );
  return users.map((user) => ({
    ...user,
    badges: getBadges(db, user.id),
    openWorkout:
      (selectOpenWorkout.get(user.id) as { title: string; status: WorkoutStatus; startedAt: string } | undefined) ?? null,
  }));
};
