import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

/** Wird direkt ausgeliefert: Neue Bilder erscheinen ohne erneuten Build. */
export const IMAGE_DIR = path.resolve(import.meta.dirname, '../../../frontend/public/images/exercises');

export const IMAGE_NAME = /^[a-z0-9_-]+\.(png|jpe?g|webp|svg)$/i;

export const listExerciseImages = (): string[] =>
  existsSync(IMAGE_DIR) ? readdirSync(IMAGE_DIR).filter((file) => IMAGE_NAME.test(file)).sort() : [];
