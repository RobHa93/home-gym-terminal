import path from 'node:path';
import { createBackup, restoreBackup } from './backup.ts';
import { DATABASE_FILE } from './database.ts';

const backupDir = process.env.BACKUP_DIR ?? path.join(path.dirname(DATABASE_FILE), 'backups');
const [command, backupFile] = process.argv.slice(2);

const isServerRunning = async (): Promise<boolean> => {
  const { HOST = '127.0.0.1', PORT = '3000' } = process.env;
  try {
    await fetch(`http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}/api/home`);
    return true;
  } catch {
    return false;
  }
};

try {
  if (command === 'backup') {
    console.log(`Backup erstellt: ${createBackup(DATABASE_FILE, backupDir)}`);
  } else if (command === 'restore' && backupFile) {
    if (await isServerRunning()) throw new Error('Bitte zuerst die Anwendung stoppen: sudo systemctl stop liftshift');
    const previous = restoreBackup(path.resolve(backupFile), DATABASE_FILE);
    console.log(`Wiederhergestellt aus ${backupFile}.${previous ? ` Bisheriger Stand: ${previous}` : ''}`);
  } else {
    throw new Error('Aufruf: npm run backup   oder   npm run restore -- <Backup-Datei>');
  }
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
