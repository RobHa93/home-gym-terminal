import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createZip, listSourceFiles } from './sourceArchive.ts';

const files = listSourceFiles(path.resolve(import.meta.dirname, '..'));

describe('Quellcode-Archiv', () => {
  it('enthält alles, was zum Bauen und für die Lizenz nötig ist', () => {
    expect(files).toEqual(expect.arrayContaining([
      'COPYING', 'LICENSE', 'package.json', 'package-lock.json', 'deploy/install.sh', 'scripts/sourceArchive.ts',
      'backend/src/index.ts', 'backend/src/database/migrations/001_initial.sql', 'frontend/src/main.tsx', 'shared/types.ts',
    ]));
  });

  it('enthält weder Abhängigkeiten noch Geheimnisse oder Trainingsdaten', () => {
    expect(files.filter((file) => /node_modules|(^|\/)dist\/|(^|\/)\.env$|^data\/|\.db/.test(file))).toEqual([]);
  });

  it('schreibt Inhalt und Umlaute unverändert', () => {
    const content = Buffer.from('Übung: Bankdrücken\n'.repeat(20));
    const zip = createZip([{ name: 'übung.txt', content }]);
    const nameLength = zip.readUInt16LE(26);
    const dataStart = 30 + nameLength;
    expect(zip.subarray(30, dataStart).toString()).toBe('übung.txt');
    expect(inflateRawSync(zip.subarray(dataStart, dataStart + zip.readUInt32LE(18)))).toEqual(content);
  });
});
