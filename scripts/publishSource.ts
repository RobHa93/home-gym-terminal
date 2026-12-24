// Teil von `npm run build`: stellt den Quellcode zum Herunterladen bereit (AGPL-3.0, Abschnitt 13).
import path from 'node:path';
import { publishSource } from './sourceArchive.ts';

const root = path.resolve(import.meta.dirname, '..');
const count = publishSource(root, path.join(root, 'dist', 'source'));
console.log(`Quellcode-Archiv erstellt: dist/source/liftshift-quellcode.zip (${count} Dateien)`);
