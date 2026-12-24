import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createBackup, restoreBackup } from './backup.ts';
import { openDatabase } from './database.ts';

let dir: string;
let file: string;
let backups: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'liftshift-backup-'));
  file = path.join(dir, 'test.db');
  backups = path.join(dir, 'backups');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const addUser = (name: string) => {
  const db = openDatabase(file);
  db.prepare(`INSERT INTO users (id, name, color, created_at) VALUES (?, ?, '#a3e635', '2026-01-01')`).run(name, name);
  db.close();
};
const listUsers = (databaseFile = file) => {
  const db = openDatabase(databaseFile);
  const names = db.prepare('SELECT name FROM users ORDER BY name').all().map((row) => row.name);
  db.close();
  return names;
};

describe('Backup und Restore', () => {
  it('stellt den gesicherten Stand her und bewahrt den bisherigen auf', () => {
    addUser('Robin');
    const backup = createBackup(file, backups);
    addUser('Alex');
    const previous = restoreBackup(backup, file);
    expect(listUsers()).toEqual(['Robin']);
    expect(listUsers(previous!)).toEqual(['Alex', 'Robin']);
  });

  it('sichert auch im laufenden Betrieb, was noch im Schreibprotokoll steht', () => {
    const db = openDatabase(file);
    db.exec(`INSERT INTO users (id, name, color, created_at) VALUES ('u', 'Robin', '#a3e635', '2026-01-01')`);
    const backup = createBackup(file, backups);
    db.close();
    expect(listUsers(backup)).toEqual(['Robin']);
  });

  it('behält 14 Tagesstände und lässt fremde Dateien in Ruhe', () => {
    addUser('Robin');
    createBackup(file, backups);
    rmSync(backups, { recursive: true });
    for (let day = 1; day <= 16; day++) {
      createBackup(file, backups, new Date(2026, 0, day));
      if (day === 1) writeFileSync(path.join(backups, 'notizen.txt'), 'x');
    }
    createBackup(file, backups, new Date(2026, 0, 16));
    const files = readdirSync(backups);
    expect(files).toHaveLength(15);
    expect(files).toContain('notizen.txt');
    expect(files).not.toContain('liftshift-2026-01-02.db');
  });

  it('lehnt beschädigte Backups ab, ohne die Datenbank anzurühren', () => {
    addUser('Robin');
    const broken = path.join(dir, 'kaputt.db');
    writeFileSync(broken, 'keine Datenbank, sondern nur etwas Text');
    expect(() => restoreBackup(broken, file)).toThrow();
    expect(() => restoreBackup(path.join(dir, 'fehlt.db'), file)).toThrow(/nicht gefunden/);
    expect(listUsers()).toEqual(['Robin']);
  });

  it('ersetzt auch eine beschädigte Datenbank und hebt sie auf', () => {
    addUser('Robin');
    const backup = createBackup(file, backups);
    writeFileSync(file, 'zerstört durch eine defekte SD-Karte');
    const previous = restoreBackup(backup, file);
    expect(listUsers()).toEqual(['Robin']);
    expect(readFileSync(previous!, 'utf8')).toContain('zerstört');
  });

  it('meldet eine fehlende Datenbank, statt ein leeres Backup anzulegen', () => {
    expect(() => createBackup(path.join(dir, 'fehlt.db'), backups)).toThrow(/nicht gefunden/);
  });
});
