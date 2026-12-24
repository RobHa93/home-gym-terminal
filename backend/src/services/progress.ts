import type { DatabaseSync } from 'node:sqlite';
import { toDayKey, toWeekKey } from '../../../shared/dates.ts';
import { computeProgress, sumXp, type Progress } from '../../../shared/gamification/progress.ts';
import type { Achievements, UnlockedBadge, User } from '../../../shared/types.ts';
import { countPerformedSets } from '../../../shared/workout.ts';
import { loadWorkouts } from './workoutStore.ts';

export const getBadges = (db: DatabaseSync, userId: string): UnlockedBadge[] =>
  db
    .prepare('SELECT badge_id AS badgeId, unlocked_at AS unlockedAt FROM user_badges WHERE user_id = ? ORDER BY unlocked_at, rowid')
    .all(userId) as unknown as UnlockedBadge[];

/** Ersetzt XP und Badges des Benutzers. Muss in der Transaktion der auslösenden Änderung laufen. */
export const recalculateProgress = (db: DatabaseSync, userId: string): Progress => {
  const progress = computeProgress(loadWorkouts(db, userId));

  db.prepare('DELETE FROM xp_events WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM user_badges WHERE user_id = ?').run(userId);

  const insertEvent = db.prepare(
    'INSERT INTO xp_events (id, user_id, type, amount, occurred_at, workout_id, exercise_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const event of progress.xpEvents) {
    insertEvent.run(event.id, userId, event.type, event.amount, event.occurredAt, event.workoutId, event.exerciseId);
  }
  const insertBadge = db.prepare('INSERT INTO user_badges (user_id, badge_id, unlocked_at) VALUES (?, ?, ?)');
  for (const badge of progress.badges) insertBadge.run(userId, badge.badgeId, badge.unlockedAt);

  return progress;
};

export const getAchievements = (db: DatabaseSync, user: User): Achievements => {
  const workouts = loadWorkouts(db, user.id);
  const { stats, badges, bests, xpEvents } = computeProgress(workouts);
  const currentWeek = toWeekKey(new Date());
  const daysThisWeek = workouts
    .filter((workout) => workout.status === 'completed' && countPerformedSets(workout) > 0)
    .map((workout) => new Date(workout.startedAt))
    .filter((date) => toWeekKey(date) === currentWeek)
    .map(toDayKey);

  return {
    xp: sumXp(xpEvents),
    stats,
    badges,
    bests: bests.sort((a, b) => a.name.localeCompare(b.name, 'de')),
    week: { activeDays: new Set(daysThisWeek).size, goal: user.weeklyGoal },
  };
};
