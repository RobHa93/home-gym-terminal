export type ExerciseType = 'strength' | 'bodyweight' | 'cardio';

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  type: ExerciseType;
  notes: string;
  /** Dateiname in frontend/public/images/exercises, leer = Platzhalter */
  image: string;
  isActive: boolean;
}

export type SetType = 'normal' | 'warmup';

export interface WorkoutSet {
  id: string;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  durationSeconds: number | null;
  distanceKm: number | null;
  completed: boolean;
  notes: string;
}

export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  name: string;
  type: ExerciseType;
  image: string;
  sets: WorkoutSet[];
}

export type WorkoutStatus = 'active' | 'paused' | 'completed';

export interface Workout {
  id: string;
  title: string;
  status: WorkoutStatus;
  startedAt: string;
  endedAt: string | null;
  /** Aktive Trainingszeit ohne Pausen, vom Server zum Zeitpunkt der Antwort berechnet. */
  activeSeconds: number;
  /** Wochenziel, das bei diesem Workout galt. Spätere Zieländerungen wirken nicht zurück. */
  weeklyGoal: number | null;
  /** Kennung der letzten Speicherung */
  revision: string;
  exercises: WorkoutExercise[];
}

export interface WorkoutListItem {
  id: string;
  title: string;
  startedAt: string;
  activeSeconds: number;
  exerciseIds: string[];
  setCount: number;
  recordCount: number;
}

export interface User {
  id: string;
  name: string;
  color: string;
  weeklyGoal: number | null;
  createdAt: string;
}

export type XpEventType = 'workout' | 'variety' | 'record' | 'weekly_goal' | 'goal_streak';

export interface XpEvent {
  id: string;
  type: XpEventType;
  amount: number;
  occurredAt: string;
  workoutId: string;
  exerciseId: string | null;
}

export interface UnlockedBadge {
  badgeId: string;
  unlockedAt: string;
}

/** Bestleistung einer Übung: höchstes Gewicht, ohne Gewicht die meisten Wiederholungen. */
export interface PersonalBest {
  exerciseId: string;
  name: string;
  weightKg: number | null;
  reps: number;
  achievedAt: string;
}

export interface ProgressStats {
  workouts: number;
  activeDays: number;
  activeSeconds: number;
  records: number;
  goalWeeks: number;
  bestGoalStreak: number;
}

export interface HomeUser extends User {
  xp: number;
  workoutCount: number;
  badges: UnlockedBadge[];
  openWorkout: { title: string; status: WorkoutStatus; startedAt: string } | null;
}

export interface HomeData {
  serverTime: string;
  users: HomeUser[];
}

export interface Achievements {
  xp: number;
  stats: ProgressStats;
  badges: UnlockedBadge[];
  bests: PersonalBest[];
  week: { activeDays: number; goal: number | null };
}

export interface CompletionSummary {
  exerciseCount: number;
  setCount: number;
  activeSeconds: number;
  records: PersonalBest[];
  xpEvents: XpEvent[];
  xpBefore: number;
  xpAfter: number;
  newBadgeIds: string[];
}

export interface ExerciseSession {
  workoutId: string;
  startedAt: string;
  sets: WorkoutSet[];
}
