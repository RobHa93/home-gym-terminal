import type {
  Achievements, CompletionSummary, Exercise, ExerciseSession, HomeData, User, Workout, WorkoutListItem,
} from '../../../shared/types';

export class ApiError extends Error {
  /** 0, wenn der Server nicht erreichbar war */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }

  get isTemporary(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

const request = async <T>(method: string, path: string, body?: unknown, options?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      ...options,
    });
  } catch {
    throw new ApiError(0, 'Keine Verbindung zum Server.');
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.error ?? 'Unerwarteter Fehler auf dem Server.');
  return data as T;
};

export type UserInput = Pick<User, 'name' | 'color' | 'weeklyGoal'>;
export type ExerciseInput = Omit<Exercise, 'id'>;

const workoutPath = (userId: string, workoutId: string) => `/users/${userId}/workouts/${workoutId}`;

export const api = {
  getHome: () => request<HomeData>('GET', '/home'),

  getUser: (id: string) => request<User>('GET', `/users/${id}`),
  createUser: (input: UserInput) => request<User>('POST', '/users', input),
  updateUser: (id: string, input: UserInput) => request<User>('PUT', `/users/${id}`, input),
  getAchievements: (id: string) => request<Achievements>('GET', `/users/${id}/achievements`),

  getExercises: () => request<Exercise[]>('GET', '/exercises'),
  getExerciseImages: () => request<string[]>('GET', '/exercise-images'),
  createExercise: (input: ExerciseInput) => request<Exercise>('POST', '/exercises', input),
  updateExercise: (id: string, input: ExerciseInput) => request<Exercise>('PUT', `/exercises/${id}`, input),
  getExerciseSessions: (userId: string, exerciseId: string) =>
    request<ExerciseSession[]>('GET', `/users/${userId}/exercises/${exerciseId}/sessions`),

  getWorkouts: (userId: string) => request<WorkoutListItem[]>('GET', `/users/${userId}/workouts`),
  getOpenWorkout: (userId: string) => request<Workout | null>('GET', `/users/${userId}/workouts/open`),
  getWorkout: (userId: string, id: string) => request<Workout>('GET', workoutPath(userId, id)),
  startWorkout: (userId: string, title: string) => request<Workout>('POST', `/users/${userId}/workouts`, { title }),
  saveWorkout: (userId: string, workout: Workout, knownRevisions: string[], options?: RequestInit) =>
    request<Workout>('PUT', workoutPath(userId, workout.id), { ...workout, knownRevisions }, options),
  deleteWorkout: (userId: string, id: string) => request<void>('DELETE', workoutPath(userId, id)),
  pauseWorkout: (userId: string, id: string) => request<Workout>('POST', `${workoutPath(userId, id)}/pause`),
  resumeWorkout: (userId: string, id: string) => request<Workout>('POST', `${workoutPath(userId, id)}/resume`),
  reopenWorkout: (userId: string, id: string) => request<Workout>('POST', `${workoutPath(userId, id)}/reopen`),
  completeWorkout: (userId: string, id: string) =>
    request<CompletionSummary>('POST', `${workoutPath(userId, id)}/complete`),
};
