// Kalendertage als lokale 'YYYY-MM-DD'-Schlüssel. Gerechnet wird mit Kalenderfeldern statt
// mit 24-Stunden-Schritten, damit die Umstellung auf Sommerzeit keine Tage verschiebt.

export const toDayKey = (date: Date): string => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
};

export const addDays = (dayKey: string, days: number): string => {
  const [year, month, day] = dayKey.split('-').map(Number);
  return toDayKey(new Date(year, month - 1, day + days));
};

/** Montag der Woche, in der das Datum liegt. */
export const toWeekKey = (date: Date): string => addDays(toDayKey(date), -((date.getDay() + 6) % 7));
