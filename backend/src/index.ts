import { createApp } from './app.ts';
import { DATABASE_FILE, openDatabase } from './database/database.ts';
import { pauseInterruptedWorkouts, shiftWorkoutTimes, writeHeartbeat } from './services/workouts.ts';

const HEARTBEAT_MS = 30_000;
const CLOCK_JUMP_MS = 60_000;

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? '127.0.0.1';

const db = openDatabase(DATABASE_FILE);

// performance.now() läuft gleichmässig weiter, auch wenn die Systemzeit verstellt wird.
let runningSince = Date.now();
let clockOffset = Date.now() - performance.now();

const followClock = () => {
  const jump = Date.now() - performance.now() - clockOffset;
  if (Math.abs(jump) < CLOCK_JUMP_MS) return;
  console.log(`Systemzeit um ${Math.round(jump / 1000)} s verstellt, Workouts werden angepasst.`);
  shiftWorkoutTimes(db, jump, new Date(runningSince).toISOString());
  runningSince += jump;
  clockOffset += jump;
};

const server = createApp(db, followClock).listen(port, host, (error) => {
  if (error) throw error;
  // Erst hier: Ein zweiter Start am belegten Port darf laufende Workouts nicht pausieren.
  pauseInterruptedWorkouts(db);
  setInterval(() => {
    followClock();
    writeHeartbeat(db);
  }, HEARTBEAT_MS);
  console.log(`LiftShift läuft auf http://${host}:${port} (Datenbank: ${DATABASE_FILE})`);
});

const shutDown = () => {
  writeHeartbeat(db);
  server.close();
  server.closeAllConnections();
  db.close();
  process.exit(0);
};
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
