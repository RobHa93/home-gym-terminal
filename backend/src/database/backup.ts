import { closeSync, copyFileSync, existsSync, fsyncSync, openSync, readdirSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { toDayKey } from '../../../shared/dates.ts';
import { backupTo } from './database.ts';

const KEEP_BACKUPS = 14;
const BACKUP_NAME = /^liftshift-\d{4}-\d{2}-\d{2}\.db$/;

/** Sichert die Datenbank des Tages und behält die neuesten 14 Stände. */
export const createBackup = (databaseFile: string, backupDir: string, now = new Date()): string => {
  // Ohne diese Prüfung würde eine fehlende Datenbank als leeres Backup gesichert.
  if (!existsSync(databaseFile)) throw new Error(`Datenbank nicht gefunden: ${databaseFile}`);
  const target = path.join(backupDir, `liftshift-${toDayKey(now)}.db`);
  const temporary = `${target}.tmp`;

  const db = new DatabaseSync(databaseFile);
  try {
    rmSync(temporary, { force: true });
    backupTo(db, temporary);
  } finally {
    db.close();
  }
  renameSync(temporary, target);

  const outdated = readdirSync(backupDir).filter((file) => BACKUP_NAME.test(file)).sort().slice(0, -KEEP_BACKUPS);
  for (const file of outdated) rmSync(path.join(backupDir, file));
  return target;
};

/** Bewahrt den aktuellen Stand auf, notfalls als Rohkopie einer beschädigten Datenbank. */
const keepCurrent = (databaseFile: string): string => {
  const copy = `${databaseFile}.vor-restore-${Date.now()}`;
  try {
    const db = new DatabaseSync(databaseFile);
    try {
      backupTo(db, copy);
    } finally {
      db.close();
    }
  } catch {
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(databaseFile + suffix)) copyFileSync(databaseFile + suffix, copy + suffix);
    }
  }
  return copy;
};

/** Ersetzt die Datenbank durch ein Backup. Der bisherige Stand bleibt als Kopie erhalten. */
export const restoreBackup = (backupFile: string, databaseFile: string): string | null => {
  if (!existsSync(backupFile)) throw new Error(`Backup nicht gefunden: ${backupFile}`);
  const backup = new DatabaseSync(backupFile, { readOnly: true });
  try {
    const { integrity_check: result } = backup.prepare('PRAGMA integrity_check').get() as { integrity_check: string };
    if (result !== 'ok') throw new Error(`Das Backup ist beschädigt: ${result}`);
    backup.prepare('SELECT count(*) FROM workouts').get();
  } finally {
    backup.close();
  }

  const previous = existsSync(databaseFile) ? keepCurrent(databaseFile) : null;

  // Erst vollständig schreiben, dann umbenennen: Ein Abbruch hinterlässt nie eine halbe Datenbank.
  const temporary = `${databaseFile}.tmp`;
  copyFileSync(backupFile, temporary);
  const handle = openSync(temporary, 'r+');
  fsyncSync(handle);
  closeSync(handle);
  // Reste des alten Schreibprotokolls würden sonst auf die neue Datei angewendet.
  for (const suffix of ['-wal', '-shm']) rmSync(databaseFile + suffix, { force: true });
  renameSync(temporary, databaseFile);
  return previous;
};
