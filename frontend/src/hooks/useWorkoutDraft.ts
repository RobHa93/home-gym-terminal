import { useCallback, useEffect, useRef, useState } from 'react';
import type { Workout } from '../../../shared/types';
import { newId } from '../../../shared/workout';
import { api, ApiError } from '../api/client';

const SAVE_DELAY_MS = 400;
const RETRY_DELAY_MS = 3000;

const isTemporary = (error: unknown): boolean => error instanceof ApiError && error.isTemporary;
const isConflict = (error: unknown): boolean => error instanceof ApiError && (error.status === 404 || error.status === 409);

/** Speichert einen Entwurf, dessen Seite schon verlassen wurde, sobald der Server erreichbar ist. */
const saveInBackground = (userId: string, workout: Workout, knownRevisions: string[]): void => {
  api.saveWorkout(userId, workout, knownRevisions, { keepalive: true }).catch((error) => {
    if (!isTemporary(error)) return;
    const known = [...knownRevisions, workout.revision];
    setTimeout(() => saveInBackground(userId, workout, known), RETRY_DELAY_MS);
  });
};

export interface WorkoutDraft {
  workout: Workout | null;
  /** Lokaler Zeitpunkt, zu dem `workout.activeSeconds` galt. */
  syncedAt: number;
  saveError: string | null;
  /** Übernimmt einen Stand vom Server und verwirft den bisherigen Entwurf. */
  replace: (workout: Workout | null) => void;
  /** Ändert den Entwurf und speichert ihn kurz darauf automatisch. */
  change: (update: (workout: Workout) => Workout) => void;
  /** Speichert ausstehende Änderungen sofort. */
  flush: () => Promise<void>;
  /** Übernimmt nur Status und Zeit, ohne laufende Eingaben zu überschreiben. */
  syncTime: (server: Workout) => void;
  /** Gleicht mit dem Server ab, z. B. nach Änderungen auf einem anderen Gerät. */
  syncFrom: (server: Workout | null) => void;
}

export const useWorkoutDraft = (userId: string): WorkoutDraft => {
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [syncedAt, setSyncedAt] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  const latest = useRef<Workout | null>(null);
  const isDirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const running = useRef<Promise<void> | null>(null);
  // Stände, die von diesem Gerät stammen oder geladen wurden. Geht nur die Antwort einer
  // Speicherung verloren, erkennt der Server den nächsten Versuch daran wieder.
  const knownRevisions = useRef<string[]>([]);

  const show = useCallback((next: Workout | null) => {
    latest.current = next;
    setWorkout(next);
  }, []);

  const replace = useCallback(
    (next: Workout | null) => {
      clearTimeout(timer.current);
      isDirty.current = false;
      knownRevisions.current = next ? [next.revision] : [];
      setSaveError(null);
      show(next);
      setSyncedAt(Date.now());
    },
    [show]
  );

  const syncTime = useCallback(
    (server: Workout) => {
      const current = latest.current;
      if (current?.id !== server.id || current.status === 'completed') return;
      show({ ...current, status: server.status, activeSeconds: server.activeSeconds, endedAt: server.endedAt });
      setSyncedAt(Date.now());
    },
    [show]
  );

  const syncFrom = useCallback(
    (server: Workout | null) => {
      if (isDirty.current || running.current) return;
      const isSame = server !== null && server.id === latest.current?.id && knownRevisions.current.includes(server.revision);
      if (isSame) syncTime(server);
      else if (server || latest.current) replace(server);
    },
    [replace, syncTime]
  );

  /** Ein anderes Gerät war schneller: dessen Stand laden, statt ihn zu überschreiben. */
  const adoptServerState = useCallback(
    async (outdated: Workout, message: string) => {
      const server = await api.getWorkout(userId, outdated.id).catch(() => null);
      const isStillUsable = server && (server.status === 'completed') === (outdated.status === 'completed');
      replace(isStillUsable ? server : null);
      setSaveError(message);
    },
    [userId, replace]
  );

  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    if (running.current) return running.current;

    const save = async () => {
      while (isDirty.current && latest.current) {
        isDirty.current = false;
        const draft = { ...latest.current, revision: newId() };
        const known = knownRevisions.current;
        knownRevisions.current = [...known.slice(-20), draft.revision];
        try {
          const saved = await api.saveWorkout(userId, draft, known);
          knownRevisions.current = [saved.revision];
          syncTime(saved);
          setSaveError(null);
        } catch (error) {
          if (isConflict(error)) {
            await adoptServerState(draft, (error as Error).message);
            throw error;
          }
          isDirty.current = true;
          setSaveError(`Noch nicht gespeichert: ${(error as Error).message}`);
          if (isTemporary(error)) {
            timer.current = setTimeout(() => void flush().catch(() => undefined), RETRY_DELAY_MS);
          }
          throw error;
        }
      }
    };
    running.current = save().finally(() => {
      running.current = null;
    });
    return running.current;
  }, [userId, syncTime, adoptServerState]);

  const change = useCallback(
    (update: (current: Workout) => Workout) => {
      if (!latest.current) return;
      show(update(latest.current));
      isDirty.current = true;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush().catch(() => undefined), SAVE_DELAY_MS);
    },
    [flush, show]
  );

  // Beim Verlassen der Seite oder Schliessen des Browsers nichts verlieren.
  useEffect(() => {
    const saveNow = () => {
      clearTimeout(timer.current);
      if (!isDirty.current || !latest.current) return;
      isDirty.current = false;
      const revision = newId();
      saveInBackground(userId, { ...latest.current, revision }, knownRevisions.current);
      knownRevisions.current = [...knownRevisions.current, revision];
    };
    window.addEventListener('pagehide', saveNow);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      saveNow();
    };
  }, [userId]);

  return { workout, syncedAt, saveError, replace, change, flush, syncTime, syncFrom };
};
