/** Fehler, dessen Meldung direkt in der Oberfläche erscheint. */
export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type Input = Record<string, unknown>;

const invalid = (label: string): never => {
  throw new HttpError(400, `Ungültiger Wert: ${label}.`);
};

export const readObject = (value: unknown, label: string): Input =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Input) : invalid(label);

export const readArray = (value: unknown, label: string): unknown[] =>
  Array.isArray(value) && value.length <= 200 ? value : invalid(label);

export const readText = (value: unknown, label: string, { max = 80, required = false } = {}): string => {
  if (typeof value !== 'string') return invalid(label);
  const text = value.trim();
  if (required && !text) throw new HttpError(400, `Bitte ausfüllen: ${label}.`);
  if (text.length > max) throw new HttpError(400, `Zu lang (höchstens ${max} Zeichen): ${label}.`);
  return text;
};

export const readChoice = <T extends string>(value: unknown, choices: readonly T[], label: string): T =>
  choices.includes(value as T) ? (value as T) : invalid(label);

export const readBoolean = (value: unknown, label: string): boolean =>
  typeof value === 'boolean' ? value : invalid(label);

export const readNumber = (value: unknown, label: string, max: number, { integer = false, min = 0 } = {}): number =>
  typeof value === 'number' && value >= min && value <= max && (!integer || Number.isInteger(value))
    ? value
    : invalid(label);

export const readOptional = <T>(value: unknown, read: (value: unknown) => T): T | null =>
  value === null || value === undefined ? null : read(value);

export const readDate = (value: unknown, label: string): string => {
  const date = new Date(typeof value === 'string' ? value : Number.NaN);
  const isPlausible = date.getFullYear() >= 2000 && date.getFullYear() < 2100;
  return isPlausible ? date.toISOString() : invalid(label);
};

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Error && error.message.includes('UNIQUE constraint failed');
