import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import express, { type ErrorRequestHandler, type Express } from 'express';
import type { HomeData } from '../../shared/types.ts';
import { IMAGE_DIR, listExerciseImages } from './services/exerciseImages.ts';
import { listExercises, saveExercise } from './services/exercises.ts';
import { getAchievements } from './services/progress.ts';
import { createUser, getUser, listHomeUsers, updateUser } from './services/users.ts';
import * as workouts from './services/workouts.ts';
import { HttpError, readObject } from './validation.ts';

const FRONTEND_DIR = path.resolve(import.meta.dirname, '../../dist');

const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  const isBadRequest = error.status === 400 || error.status === 413;
  if (!isBadRequest) console.error(error);
  res.status(isBadRequest ? error.status : 500).json({ error: isBadRequest ? 'Ungültige Anfrage.' : 'Unerwarteter Fehler auf dem Server.' });
};

/** `beforeRequest` läuft vor jeder API-Anfrage, also bevor eine Zeit geschrieben wird. */
export const createApp = (db: DatabaseSync, beforeRequest: () => void = () => {}): Express => {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  const api = express.Router();
  api.use((_req, _res, next) => {
    beforeRequest();
    next();
  });
  const body = (req: express.Request) => readObject(req.body, 'Anfrage');

  api.get('/home', (_req, res) => {
    const home: HomeData = { serverTime: new Date().toISOString(), users: listHomeUsers(db) };
    res.json(home);
  });

  api.get('/exercises', (_req, res) => void res.json(listExercises(db)));
  api.get('/exercise-images', (_req, res) => void res.json(listExerciseImages()));
  api.post('/exercises', (req, res) => void res.status(201).json(saveExercise(db, null, body(req))));
  api.put('/exercises/:id', (req, res) => void res.json(saveExercise(db, req.params.id, body(req))));

  api.post('/users', (req, res) => void res.status(201).json(createUser(db, body(req))));
  api.get('/users/:userId', (req, res) => void res.json(getUser(db, req.params.userId)));
  api.put('/users/:userId', (req, res) => void res.json(updateUser(db, req.params.userId, body(req))));
  api.get('/users/:userId/achievements', (req, res) => void res.json(getAchievements(db, getUser(db, req.params.userId))));
  api.get('/users/:userId/exercises/:exerciseId/sessions', (req, res) =>
    void res.json(workouts.listExerciseSessions(db, req.params.userId, req.params.exerciseId))
  );

  api.get('/users/:userId/workouts', (req, res) => void res.json(workouts.listCompletedWorkouts(db, req.params.userId)));
  api.get('/users/:userId/workouts/open', (req, res) => void res.json(workouts.getOpenWorkout(db, req.params.userId)));
  api.post('/users/:userId/workouts', (req, res) =>
    void res.status(201).json(workouts.startWorkout(db, getUser(db, req.params.userId), body(req)))
  );
  api.get('/users/:userId/workouts/:id', (req, res) => void res.json(workouts.getWorkout(db, req.params.userId, req.params.id)));
  api.put('/users/:userId/workouts/:id', (req, res) =>
    void res.json(workouts.saveWorkout(db, req.params.userId, req.params.id, body(req)))
  );
  api.delete('/users/:userId/workouts/:id', (req, res) => {
    workouts.deleteWorkout(db, req.params.userId, req.params.id);
    res.status(204).end();
  });
  api.post('/users/:userId/workouts/:id/pause', (req, res) => void res.json(workouts.pauseWorkout(db, req.params.userId, req.params.id)));
  api.post('/users/:userId/workouts/:id/resume', (req, res) => void res.json(workouts.resumeWorkout(db, req.params.userId, req.params.id)));
  api.post('/users/:userId/workouts/:id/reopen', (req, res) => void res.json(workouts.reopenWorkout(db, req.params.userId, req.params.id)));
  api.post('/users/:userId/workouts/:id/complete', (req, res) => void res.json(workouts.completeWorkout(db, req.params.userId, req.params.id)));

  api.use((_req, _res, next) => next(new HttpError(404, 'Nicht gefunden.')));

  app.use('/api', api);
  app.use('/images/exercises', express.static(IMAGE_DIR));
  app.use(express.static(FRONTEND_DIR));
  app.use(handleError);
  return app;
};
