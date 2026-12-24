import { copyFileSync, cpSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupTo, openDatabase } from './database.ts';

const MIGRATIONS = path.join(import.meta.dirname, 'migrations');
const INSERT_USER = `INSERT INTO users (id, name, color, created_at) VALUES ('u1', 'Robin', '#a3e635', '2026-01-01')`;

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'liftshift-test-'));
  file = path.join(dir, 'data', 'test.db');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const countUsers = (databaseFile: string): number => {
  const db = openDatabase(databaseFile);
  const { count } = db.prepare('SELECT count(*) AS count FROM users').get() as { count: number };
  db.close();
  return count;
};

describe('Datenbank', () => {
  it('behält Daten nach dem Schliessen und führt Migrationen nur einmal aus', () => {
    const db = openDatabase(file);
    db.exec(INSERT_USER);
    db.close();
    expect(countUsers(file)).toBe(1);
  });

  it('erzwingt Fremdschlüssel', () => {
    const db = openDatabase(file);
    expect(() => db.exec(`INSERT INTO user_badges VALUES ('niemand', 'x', '2026-01-01')`)).toThrow(/FOREIGN KEY/);
    db.close();
  });

  it('stellt ein Backup vollständig wieder her', () => {
    const db = openDatabase(file);
    db.exec(INSERT_USER);
    const backup = path.join(dir, 'backup.db');
    backupTo(db, backup);
    db.exec('DELETE FROM users');
    db.close();
    copyFileSync(backup, file);
    expect(countUsers(file)).toBe(1);
  });

  it('sichert vor neuen Migrationen und macht fehlerhafte rückgängig', () => {
    const db = openDatabase(file);
    db.exec(INSERT_USER);
    db.close();

    const migrationsDir = mkdtempSync(path.join(dir, 'migrations-'));
    cpSync(MIGRATIONS, migrationsDir, { recursive: true });
    writeFileSync(path.join(migrationsDir, '900_broken.sql'), 'CREATE TABLE extra (id TEXT); DELETE FROM users; UNSINN;');
    expect(() => openDatabase(file, migrationsDir)).toThrow();
    expect(readdirSync(path.join(dir, 'data', 'backups'))).toHaveLength(1);
    expect(countUsers(file)).toBe(1);

    writeFileSync(path.join(migrationsDir, '900_broken.sql'), 'CREATE TABLE extra (id TEXT);');
    const migrated = openDatabase(file, migrationsDir);
    expect(migrated.prepare('PRAGMA user_version').get()).toEqual({ user_version: 900 });
    migrated.close();
  });
});
