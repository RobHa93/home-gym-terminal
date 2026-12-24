import { addDays, toDayKey, toWeekKey } from '../dates.ts';
import type { PersonalBest, ProgressStats, UnlockedBadge, Workout, WorkoutExercise, XpEvent, XpEventType } from '../types.ts';
import { getPerformedExercises, getPerformedSets } from '../workout.ts';
import { BADGES, GOAL_STREAK_WEEKS, VARIETY_MIN_EXERCISES, XP } from './rules.ts';

export interface WorkoutRecord extends PersonalBest {
  workoutId: string;
}

export interface Progress {
  stats: ProgressStats;
  xpEvents: XpEvent[];
  badges: UnlockedBadge[];
  records: WorkoutRecord[];
  bests: PersonalBest[];
}

export const sumXp = (events: XpEvent[]): number => events.reduce((sum, event) => sum + event.amount, 0);

interface Best {
  weightKg: number | null;
  reps: number;
}

/** Bester regulärer Satz, getrennt nach Sätzen mit Gewicht und reinem Körpergewicht. */
const getBests = (exercise: WorkoutExercise): { weighted?: Best; bodyweight?: Best } => {
  let weighted: Best | undefined;
  let bodyweight: Best | undefined;
  if (exercise.type === 'cardio') return {};

  for (const { setType, weightKg, reps } of getPerformedSets(exercise)) {
    if (setType === 'warmup') continue;
    const candidate = { weightKg: weightKg || null, reps: reps ?? 0 };
    if (candidate.weightKg === null) {
      if (!bodyweight || candidate.reps > bodyweight.reps) bodyweight = candidate;
      continue;
    }
    const bestWeight = weighted?.weightKg ?? 0;
    const isHeavier = candidate.weightKg > bestWeight;
    const hasMoreReps = candidate.weightKg === bestWeight && candidate.reps > (weighted?.reps ?? 0);
    if (isHeavier || hasMoreReps) weighted = candidate;
  }
  return { weighted, bodyweight };
};

/**
 * Berechnet XP, Badges und Rekorde vollständig aus den abgeschlossenen Workouts, indem sie
 * chronologisch durchgespielt werden. Dieselben Workouts ergeben immer dasselbe Ergebnis.
 * Bearbeiten, Wiederöffnen oder Löschen kann deshalb weder XP verdoppeln noch Reste hinterlassen.
 */
export const computeProgress = (workouts: Workout[]): Progress => {
  const history = workouts
    .filter((workout) => workout.status === 'completed' && getPerformedExercises(workout).length > 0)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));

  const stats: ProgressStats = { workouts: 0, activeDays: 0, activeSeconds: 0, records: 0, goalWeeks: 0, bestGoalStreak: 0 };
  const xpEvents: XpEvent[] = [];
  const badges: UnlockedBadge[] = [];
  const records: WorkoutRecord[] = [];
  const bests = new Map<string, { weighted?: PersonalBest; bodyweight?: PersonalBest }>();
  const daysByWeek = new Map<string, Set<string>>();
  const goalStreakByWeek = new Map<string, number>();

  for (const workout of history) {
    const occurredAt = workout.endedAt ?? workout.startedAt;
    const award = (type: XpEventType, exerciseId: string | null = null) =>
      xpEvents.push({
        id: [type, workout.id, exerciseId].filter(Boolean).join(':'),
        type,
        amount: XP[type],
        occurredAt,
        workoutId: workout.id,
        exerciseId,
      });

    const performed = getPerformedExercises(workout);
    stats.workouts++;
    stats.activeSeconds += workout.activeSeconds;
    award('workout');
    if (performed.length >= VARIETY_MIN_EXERCISES) award('variety');

    for (const exercise of performed) {
      const previous = bests.get(exercise.exerciseId) ?? {};
      const current = getBests(exercise);
      const toPersonalBest = (best: Best): PersonalBest => ({
        ...best,
        exerciseId: exercise.exerciseId,
        name: exercise.name,
        achievedAt: workout.startedAt,
      });
      const { weighted, bodyweight } = current;
      // Das erste Mal ist noch kein Rekord: Es gibt nichts zu übertreffen.
      const isWeightRecord = !!weighted && !!previous.weighted && weighted.weightKg! > previous.weighted.weightKg!;
      const isRepsRecord = !!bodyweight && !!previous.bodyweight && bodyweight.reps > previous.bodyweight.reps;

      if (isWeightRecord || isRepsRecord) {
        records.push({ ...toPersonalBest(isWeightRecord ? weighted! : bodyweight!), workoutId: workout.id });
        stats.records++;
        award('record', exercise.exerciseId);
      }
      const isBestWeight =
        weighted &&
        (!previous.weighted ||
          weighted.weightKg! > previous.weighted.weightKg! ||
          (weighted.weightKg === previous.weighted.weightKg && weighted.reps > previous.weighted.reps));
      bests.set(exercise.exerciseId, {
        weighted: isBestWeight ? toPersonalBest(weighted) : previous.weighted,
        bodyweight:
          bodyweight && (!previous.bodyweight || isRepsRecord) ? toPersonalBest(bodyweight) : previous.bodyweight,
      });
    }

    const date = new Date(workout.startedAt);
    const week = toWeekKey(date);
    const days = daysByWeek.get(week) ?? new Set();
    if (!days.has(toDayKey(date))) stats.activeDays++;
    days.add(toDayKey(date));
    daysByWeek.set(week, days);

    if (workout.weeklyGoal && days.size >= workout.weeklyGoal && !goalStreakByWeek.has(week)) {
      const streak = (goalStreakByWeek.get(addDays(week, -7)) ?? 0) + 1;
      goalStreakByWeek.set(week, streak);
      stats.goalWeeks++;
      stats.bestGoalStreak = Math.max(stats.bestGoalStreak, streak);
      award('weekly_goal');
      if (streak % GOAL_STREAK_WEEKS === 0) award('goal_streak');
    }

    for (const badge of BADGES) {
      const isUnlocked = badges.some(({ badgeId }) => badgeId === badge.id);
      if (!isUnlocked && stats[badge.stat] >= badge.target) badges.push({ badgeId: badge.id, unlockedAt: occurredAt });
    }
  }

  return {
    stats,
    xpEvents,
    badges,
    records,
    bests: [...bests.values()].flatMap((best) => best.weighted ?? best.bodyweight ?? []),
  };
};
