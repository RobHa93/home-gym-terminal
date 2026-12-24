import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { XP } from '../../shared/gamification/rules.ts';
import type { Achievements, CompletionSummary, Exercise, HomeData, User, Workout, WorkoutListItem, WorkoutSet } from '../../shared/types.ts';
import { newId } from '../../shared/workout.ts';
import { createApp } from './app.ts';
import { openDatabase } from './database/database.ts';
import { pauseInterruptedWorkouts, shiftWorkoutTimes, writeHeartbeat } from './services/workouts.ts';

let db: DatabaseSync;
let server: Server;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-01-05T10:00:00') });
  db = openDatabase(':memory:');
  server = createApp(db).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
});

afterEach(() => {
  vi.useRealTimers();
  server.closeAllConnections();
  server.close();
  db.close();
});

const revisions = new Map<string, string>();

/** Wie die Oberfläche: kennt den zuletzt gespeicherten Stand jedes Workouts. */
const request = async <T = any>(method: string, path: string, body?: any): Promise<{ status: number; data: T }> => {
  if (method === 'PUT' && path.includes('/workouts/') && !body.knownRevisions) {
    const revision = newId();
    body = { status: 'active', ...body, revision, knownRevisions: [revisions.get(body.id) ?? body.revision] };
  }
  const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (data?.revision) revisions.set(data.id, data.revision);
  return { status: response.status, data };
};

const minutes = (count: number) => vi.setSystemTime(Date.now() + count * 60_000);

const createUser = async (name = 'Robin', weeklyGoal: number | null = null) =>
  (await request<User>('POST', '/users', { name, color: '#a3e635', weeklyGoal })).data;

const makeSet = (weightKg: number, reps = 5, completed = true): WorkoutSet => ({
  id: newId(), setType: 'normal', weightKg, reps, durationSeconds: null, distanceKm: null, completed, notes: '',
});

const withSets = (workout: Workout, sets: WorkoutSet[]) => ({
  ...workout, exercises: [{ id: newId(), exerciseId: 'brustpresse', sets }],
});

const start = async (user: User) => (await request<Workout>('POST', `/users/${user.id}/workouts`, { title: 'Push' })).data;

const train = async (user: User, weightKg = 50) => {
  const workout = await start(user);
  const url = `/users/${user.id}/workouts/${workout.id}`;
  await request('PUT', url, withSets(workout, [makeSet(weightKg)]));
  minutes(30);
  const summary = (await request<CompletionSummary>('POST', `${url}/complete`)).data;
  return { id: workout.id, url, summary };
};

const getHomeUser = async (user: User) =>
  (await request<HomeData>('GET', '/home')).data.users.find(({ id }) => id === user.id)!;

describe('Benutzer', () => {
  it('legt Benutzer an und bearbeitet sie', async () => {
    const user = await createUser(' Robin ', 3);
    expect(user).toMatchObject({ name: 'Robin', weeklyGoal: 3 });
    const updated = await request('PUT', `/users/${user.id}`, { name: 'Rob', color: '#38bdf8', weeklyGoal: null });
    expect(updated.data).toMatchObject({ id: user.id, name: 'Rob', color: '#38bdf8', weeklyGoal: null });
  });

  it('lehnt doppelte, leere und ungültige Angaben ab', async () => {
    await createUser('Robin');
    const attempt = async (input: object) => (await request('POST', '/users', { name: 'Neu', color: '#a3e635', weeklyGoal: 3, ...input })).status;
    expect(await attempt({ name: 'robin' })).toBe(409);
    expect(await attempt({ name: '  ' })).toBe(400);
    expect(await attempt({ weeklyGoal: 8 })).toBe(400);
    expect(await attempt({ color: 'red' })).toBe(400);
  });
});

describe('Übungen', () => {
  const input = { name: 'Klimmzug', muscleGroup: 'Rücken', equipment: 'Körpergewicht', type: 'bodyweight', notes: '', image: '', isActive: true };

  it('bringt Startübungen mit und erlaubt eigene', async () => {
    expect((await request<Exercise[]>('GET', '/exercises')).data).toHaveLength(15);
    expect((await request('POST', '/exercises', input)).status).toBe(201);
    expect((await request('POST', '/exercises', { ...input, name: 'klimmzug' })).status).toBe(409);
    expect((await request('POST', '/exercises', { ...input, name: 'X', type: 'yoga' })).status).toBe(400);
  });

  it('speichert Bilder und lehnt Pfade ab', async () => {
    const exercises = (await request<Exercise[]>('GET', '/exercises')).data;
    expect(exercises.every((exercise) => /^[a-z-]+\.png$/.test(exercise.image))).toBe(true);
    const { data } = await request<Exercise>('POST', '/exercises', { ...input, image: 'pull-up.webp' });
    expect(data.image).toBe('pull-up.webp');
    expect((await request('PUT', `/exercises/${data.id}`, { ...input, image: '../geheim.png' })).status).toBe(400);
    expect((await request('GET', '/exercise-images')).status).toBe(200);
  });

  it('lässt Trainingsdaten beim Umbenennen und Deaktivieren unberührt', async () => {
    const user = await createUser();
    const { url } = await train(user);
    const exercise = { name: 'Chest Press', muscleGroup: 'Brust', equipment: 'Maschine', type: 'strength', notes: '', image: '', isActive: false };
    expect((await request('PUT', '/exercises/brustpresse', exercise)).status).toBe(200);
    const workout = (await request<Workout>('GET', url)).data;
    expect(workout.exercises[0]).toMatchObject({ exerciseId: 'brustpresse', name: 'Chest Press', sets: [{ weightKg: 50 }] });
    expect((await request('PUT', '/exercises/brustpresse', { ...exercise, type: 'cardio' })).status).toBe(409);
  });
});

describe('Workout-Ablauf', () => {
  it('zählt Pausen nicht zur Trainingszeit', async () => {
    const user = await createUser();
    const workout = await start(user);
    const url = `/users/${user.id}/workouts/${workout.id}`;
    minutes(10);
    expect((await request('POST', `${url}/pause`)).data).toMatchObject({ status: 'paused', activeSeconds: 600 });
    minutes(20);
    expect((await request('POST', `${url}/pause`)).data.activeSeconds).toBe(600);
    await request('POST', `${url}/resume`);
    minutes(5);
    await request('PUT', url, withSets(workout, [makeSet(50)]));
    expect((await request('POST', `${url}/complete`)).data.activeSeconds).toBe(900);
  });

  it('erlaubt nur ein offenes Workout pro Benutzer', async () => {
    const [robin, alex] = [await createUser('Robin'), await createUser('Alex')];
    await start(robin);
    expect((await request('POST', `/users/${robin.id}/workouts`, { title: '' })).status).toBe(409);
    expect((await request('POST', `/users/${alex.id}/workouts`, { title: '' })).status).toBe(201);
  });

  it('schliesst kein Workout ohne abgehakten Satz ab', async () => {
    const user = await createUser();
    const workout = await start(user);
    const url = `/users/${user.id}/workouts/${workout.id}`;
    await request('PUT', url, withSets(workout, [makeSet(50, 5, false)]));
    expect((await request('POST', `${url}/complete`)).status).toBe(422);
    expect((await request('GET', `/users/${user.id}/workouts/open`)).data.id).toBe(workout.id);
  });

  it('verwirft ein Workout ohne Spuren', async () => {
    const user = await createUser();
    const workout = await start(user);
    expect((await request('DELETE', `/users/${user.id}/workouts/${workout.id}`)).status).toBe(204);
    expect(await getHomeUser(user)).toMatchObject({ xp: 0, workoutCount: 0, badges: [], openWorkout: null });
  });

  it('liefert beim Abschluss eine Zusammenfassung mit Rekorden, XP und Badges', async () => {
    const user = await createUser();
    expect((await train(user, 50)).summary).toMatchObject({
      exerciseCount: 1, setCount: 1, activeSeconds: 1800, records: [], xpBefore: 0, xpAfter: XP.workout, newBadgeIds: ['first_workout'],
    });
    minutes(24 * 60);
    expect((await train(user, 55)).summary).toMatchObject({
      records: [{ name: 'Brustpresse', weightKg: 55 }], xpAfter: 2 * XP.workout + XP.record, newBadgeIds: ['first_record'],
    });
  });

  it('vergibt bei doppeltem Abschluss keine doppelten XP', async () => {
    const user = await createUser();
    const { url } = await train(user);
    expect((await request('POST', `${url}/complete`)).status).toBe(409);
    expect((await getHomeUser(user)).xp).toBe(XP.workout);
  });

  it('speichert ganz oder gar nicht', async () => {
    const user = await createUser();
    const workout = await start(user);
    const url = `/users/${user.id}/workouts/${workout.id}`;
    await request('PUT', url, withSets(workout, [makeSet(50)]));
    const broken = { ...withSets(workout, [makeSet(60)]), title: 'Neu' };
    broken.exercises.push({ id: newId(), exerciseId: 'gibt-es-nicht', sets: [] });
    expect((await request('PUT', url, broken)).status).toBeGreaterThanOrEqual(400);
    expect((await request('PUT', url, withSets(workout, [makeSet(-1)]))).status).toBe(400);
    expect((await request<Workout>('GET', url)).data).toMatchObject({ title: 'Push', exercises: [{ sets: [{ weightKg: 50 }] }] });
  });
});

describe('Neustart und Uhr', () => {
  it('zählt nach einem Stromausfall nur bis zum letzten Lebenszeichen', async () => {
    const user = await createUser();
    const workout = await start(user);
    await request('PUT', `/users/${user.id}/workouts/${workout.id}`, withSets(workout, [makeSet(50)]));
    minutes(30);
    writeHeartbeat(db);
    minutes(600);
    pauseInterruptedWorkouts(db);
    expect((await request<Workout>('GET', `/users/${user.id}/workouts/open`)).data).toMatchObject({
      id: workout.id, status: 'paused', activeSeconds: 1800, exercises: [{ sets: [{ weightKg: 50 }] }],
    });
    expect((await getHomeUser(user)).openWorkout).toMatchObject({ title: 'Push', status: 'paused' });
  });

  it('verschiebt Workouts, wenn die Systemzeit nachträglich gestellt wird', async () => {
    const [robin, alex] = [await createUser('Robin'), await createUser('Alex')];
    const old = await train(alex);
    const oldStart = (await request<Workout>('GET', old.url)).data.startedAt;
    minutes(1);
    const serverStartedAt = new Date().toISOString();
    await train(alex);
    await start(robin);
    minutes(10);
    minutes(48 * 60);
    shiftWorkoutTimes(db, 48 * 3600_000, serverStartedAt);

    const { data } = await request<Workout>('GET', `/users/${robin.id}/workouts/open`);
    expect(data.activeSeconds).toBe(600);
    expect(data.startedAt).toBe(new Date(Date.now() - 600_000).toISOString());
    const [finished, untouched] = (await request<WorkoutListItem[]>('GET', `/users/${alex.id}/workouts`)).data;
    expect(Date.parse(finished.startedAt)).toBe(Date.parse(serverStartedAt) + 48 * 3600_000);
    expect(untouched.startedAt).toBe(oldStart);
  });

  it('begrenzt ein vergessenes Workout auf 24 Stunden, damit es bearbeitbar bleibt', async () => {
    const user = await createUser();
    const workout = await start(user);
    const url = `/users/${user.id}/workouts/${workout.id}`;
    await request('PUT', url, withSets(workout, [makeSet(50)]));
    minutes(30 * 60);
    expect((await request('POST', `${url}/complete`)).data.activeSeconds).toBe(86_400);
    const { data } = await request<Workout>('GET', url);
    expect((await request('PUT', url, { ...data, title: 'Lang' })).status).toBe(200);
  });
});

describe('Zwei Geräte', () => {
  it('lehnt einen veralteten Stand ab, statt neuere Sätze zu überschreiben', async () => {
    const user = await createUser();
    const workout = await start(user);
    const url = `/users/${user.id}/workouts/${workout.id}`;
    const save = (sets: WorkoutSet[], revision: string, knownRevisions: string[], status = 'active') =>
      request('PUT', url, { ...withSets(workout, sets), status, revision, knownRevisions });

    expect((await save([makeSet(50), makeSet(55)], 'tablet-1', [workout.revision])).status).toBe(200);
    expect((await save([makeSet(40)], 'handy-1', [workout.revision])).status).toBe(409);
    // Ging nur die Antwort verloren, kennt das Gerät seine eigene Speicherung.
    expect((await save([makeSet(60)], 'tablet-2', [workout.revision, 'tablet-1'])).status).toBe(200);
    await request('POST', `${url}/complete`);
    expect((await save([makeSet(1)], 'tablet-3', ['tablet-2'])).status).toBe(409);
    expect((await request<Workout>('GET', url)).data.exercises[0].sets).toMatchObject([{ weightKg: 60 }]);
  });
});

describe('Vergangene Workouts', () => {
  it('berechnet nach dem Bearbeiten alles neu', async () => {
    const user = await createUser();
    const first = await train(user, 50);
    minutes(24 * 60);
    await train(user, 55);
    const workout = (await request<Workout>('GET', first.url)).data;
    const edited = { ...withSets(workout, [makeSet(70)]), title: 'Korrigiert', activeSeconds: 3600 };
    expect((await request('PUT', first.url, edited)).data).toMatchObject({ title: 'Korrigiert', activeSeconds: 3600 });

    const home = await getHomeUser(user);
    expect(home.xp).toBe(2 * XP.workout);
    expect(home.badges.map(({ badgeId }) => badgeId)).toEqual(['first_workout']);
  });

  it('setzt ein abgeschlossenes Workout ohne Duplikat, Zeitsprung und doppelte XP fort', async () => {
    const user = await createUser();
    const { id, url } = await train(user);
    minutes(120);
    expect((await request('POST', `${url}/reopen`)).data).toMatchObject({ id, status: 'active', activeSeconds: 1800 });
    expect((await getHomeUser(user)).xp).toBe(0);
    minutes(10);
    expect((await request('POST', `${url}/complete`)).data).toMatchObject({ activeSeconds: 2400, xpAfter: XP.workout });
    expect((await request<WorkoutListItem[]>('GET', `/users/${user.id}/workouts`)).data).toHaveLength(1);
  });

  it('öffnet kein zweites Workout, solange eines offen ist', async () => {
    const user = await createUser();
    const { url } = await train(user);
    await start(user);
    expect((await request('POST', `${url}/reopen`)).status).toBe(409);
  });

  it('entfernt beim Löschen XP und Badges', async () => {
    const user = await createUser();
    const { url } = await train(user);
    await request('DELETE', url);
    expect(await getHomeUser(user)).toMatchObject({ xp: 0, workoutCount: 0, badges: [] });
  });

  it('zeigt Liste, letztes Training und Erfolge', async () => {
    const user = await createUser('Robin', 1);
    await train(user, 50);
    minutes(24 * 60);
    await train(user, 55);
    const list = (await request<WorkoutListItem[]>('GET', `/users/${user.id}/workouts`)).data;
    expect(list.map(({ recordCount }) => recordCount)).toEqual([1, 0]);
    const sessions = (await request('GET', `/users/${user.id}/exercises/brustpresse/sessions`)).data;
    expect(sessions[0].sets[0].weightKg).toBe(55);
    expect((await request<Achievements>('GET', `/users/${user.id}/achievements`)).data).toMatchObject({
      stats: { workouts: 2, records: 1 }, bests: [{ weightKg: 55 }], week: { activeDays: 2, goal: 1 },
    });
  });
});

describe('Trennung der Benutzer', () => {
  it('gibt fremde Workouts weder preis noch frei', async () => {
    const [robin, alex] = [await createUser('Robin'), await createUser('Alex')];
    const { id } = await train(robin);
    const foreignUrl = `/users/${alex.id}/workouts/${id}`;
    expect((await request('GET', foreignUrl)).status).toBe(404);
    expect((await request('PUT', foreignUrl, { title: 'x', exercises: [], revision: 'x', knownRevisions: [] })).status).toBe(404);
    expect((await request('POST', `${foreignUrl}/reopen`)).status).toBe(404);
    expect((await request('DELETE', foreignUrl)).status).toBe(404);
    expect((await request('GET', `/users/${alex.id}/workouts`)).data).toEqual([]);
    expect(await getHomeUser(alex)).toMatchObject({ xp: 0, workoutCount: 0 });
    expect(await getHomeUser(robin)).toMatchObject({ xp: XP.workout, workoutCount: 1 });
  });
});
