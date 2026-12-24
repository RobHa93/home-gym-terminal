// Packt den Quellcode als ZIP. Ohne Zusatzpaket und ohne Git, damit auch ein
// heruntergeladenes Archiv wieder gebaut und weitergegeben werden kann.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';

// Nur Aufgeführtes kommt ins Archiv. So gelangen .env, Datenbank und Backups nie hinein.
const INCLUDED = [
  '.env.example', '.gitattributes', '.gitignore', '.nvmrc', 'COPYING', 'LICENSE', 'README.md', 'WORKBOOK.md',
  'backend', 'deploy', 'docs', 'frontend', 'package-lock.json', 'package.json', 'scripts', 'shared', 'start.cmd',
  'tsconfig.json', 'vite.config.ts', 'vitest.config.ts',
];
const EXCLUDED_NAME = /^(node_modules|dist|\.env|\.git|\.DS_Store)$|\.(db|db-wal|db-shm|log)$/;

const collectFiles = (root: string, relative: string): string[] => {
  if (EXCLUDED_NAME.test(path.posix.basename(relative))) return [];
  const entry = readdirSync(path.join(root, path.posix.dirname(relative)), { withFileTypes: true })
    .find(({ name }) => name === path.posix.basename(relative));
  if (!entry) throw new Error(`Für das Quellcode-Archiv fehlt: ${relative}`);
  if (entry.isFile()) return [relative];
  if (!entry.isDirectory()) return [];
  return readdirSync(path.join(root, relative)).sort().flatMap((name) => collectFiles(root, `${relative}/${name}`));
};

export const listSourceFiles = (root: string): string[] => INCLUDED.flatMap((name) => collectFiles(root, name));

const UTF8_NAMES = 0x0800;
const DEFLATE = 8;
const DOS_DATE_1980 = 0x0021;
const UNIX = 3 << 8;

/** Aufbau nach der ZIP-Spezifikation: je Datei Kopf und Daten, am Ende das Inhaltsverzeichnis. */
export const createZip = (files: { name: string; content: Buffer }[]): Buffer => {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const { name, content } of files) {
    const fileName = Buffer.from(name, 'utf8');
    const data = deflateRawSync(content);
    // Felder, die im Dateikopf und im Verzeichnis gleich sind
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(20, 0);
    shared.writeUInt16LE(UTF8_NAMES, 2);
    shared.writeUInt16LE(DEFLATE, 4);
    shared.writeUInt16LE(DOS_DATE_1980, 8);
    shared.writeUInt32LE(crc32(content), 10);
    shared.writeUInt32LE(data.length, 14);
    shared.writeUInt32LE(content.length, 18);
    shared.writeUInt16LE(fileName.length, 22);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(UNIX | 20, 4);
    shared.copy(entry, 6);
    // Shell-Skripte bleiben nach dem Entpacken ausführbar.
    entry.writeUInt32LE(((name.endsWith('.sh') ? 0o100755 : 0o100644) << 16) >>> 0, 38);
    entry.writeUInt32LE(offset, 42);
    directory.push(entry, fileName);

    const header = [Buffer.from([0x50, 0x4b, 0x03, 0x04]), shared, fileName, data];
    parts.push(...header);
    offset += header.reduce((sum, part) => sum + part.length, 0);
  }

  const directorySize = directory.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...directory, end]);
};

/** Legt Quellcode und Lizenztext in den öffentlichen Ordner, den der Server ausliefert. */
export const publishSource = (root: string, targetDir: string): number => {
  const files = listSourceFiles(root).map((name) => ({
    name: `liftshift/${name}`,
    content: readFileSync(path.join(root, name)),
  }));
  mkdirSync(targetDir, { recursive: true });
  writeFileSync(path.join(targetDir, 'liftshift-quellcode.zip'), createZip(files));
  writeFileSync(path.join(targetDir, 'AGPL-3.0.txt'), readFileSync(path.join(root, 'COPYING')));
  return files.length;
};
