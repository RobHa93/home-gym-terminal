import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DATABASE_FILE = process.env.DATABASE_FILE ?? path.resolve(import.meta.dirname, '../../../data/liftshift.db');

const MIGRATIONS_DIR = path.join(import.meta.dirname, 'migrations');

export const transaction = <T>(db: DatabaseSync, run: () => T): T => {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
};

const getVersion = (db: DatabaseSync): number =>
  (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;

/** Führt fehlende Migrationen aus. Die Dateien 001_*.sql, 002_*.sql … entsprechen den Versionen 1, 2 … */
export const migrate = (db: DatabaseSync, migrationsDir = MIGRATIONS_DIR): void => {
  const files = readdirSync(migrationsDir).filter((file) => file.endsWith('.sql')).sort();
  for (const file of files) {
    const version = Number.parseInt(file, 10);
    if (version <= getVersion(db)) continue;
    transaction(db, () => {
      db.exec(readFileSync(path.join(migrationsDir, file), 'utf8'));
      db.exec(`PRAGMA user_version = ${version}`);
    });
  }
};

/** Schreibt eine vollständige, in sich konsistente Kopie, auch im laufenden Betrieb. */
export const backupTo = (db: DatabaseSync, target: string): void => {
  mkdirSync(path.dirname(target), { recursive: true });
  db.prepare('VACUUM INTO ?').run(target);
};

export const openDatabase = (file: string, migrationsDir = MIGRATIONS_DIR): DatabaseSync => {
  const isExisting = file !== ':memory:' && existsSync(file);
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });

  const db = new DatabaseSync(file);
  try {
    // FULL: Eine bestätigte Eingabe übersteht auch einen Stromausfall.
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    const latest = Math.max(...readdirSync(migrationsDir).map((name) => Number.parseInt(name, 10) || 0));
    if (isExisting && getVersion(db) < latest) {
      backupTo(db, path.join(path.dirname(file), 'backups', `vor-migration-${latest}-${Date.now()}.db`));
    }
    migrate(db, migrationsDir);
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
};
