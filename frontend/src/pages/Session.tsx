import { useCallback, useEffect, useState } from 'react';
import { CheckCheck, ClipboardList, Dumbbell, History, LogOut, Trophy, type LucideIcon } from 'lucide-react';
import type { CompletionSummary, User, Workout } from '../../../shared/types';
import { countOpenSets, countPerformedSets } from '../../../shared/workout';
import { api, ApiError } from '../api/client';
import { Avatar, Button, ErrorNote, Modal } from '../components/ui';
import { UserForm } from '../components/UserForm';
import { WorkoutClock } from '../components/WorkoutClock';
import { WorkoutSummary } from '../components/WorkoutSummary';
import { useWorkoutDraft } from '../hooks/useWorkoutDraft';
import { AchievementsPage } from './AchievementsPage';
import { ExercisesPage } from './ExercisesPage';
import { HistoryPage } from './HistoryPage';
import { WorkoutPage } from './WorkoutPage';

const SYNC_MS = 60_000;

type View = 'workout' | 'exercises' | 'history' | 'achievements';

const NAVIGATION: { view: View; label: string; Icon: LucideIcon }[] = [
  { view: 'workout', label: 'Workout', Icon: Dumbbell },
  { view: 'exercises', label: 'Übungen', Icon: ClipboardList },
  { view: 'history', label: 'Historie', Icon: History },
  { view: 'achievements', label: 'Erfolge', Icon: Trophy },
];

export const Session = ({ userId, onEnd }: { userId: string; onEnd: () => void }) => {
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<View>('workout');
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<'profile' | 'finish' | null>(null);
  const [summary, setSummary] = useState<CompletionSummary | null>(null);
  // Liegt hier und nicht auf der Workout-Seite, damit ein Seitenwechsel nichts unterbricht.
  const draft = useWorkoutDraft(userId);
  const { workout, replace, syncTime, syncFrom, flush } = draft;

  const load = useCallback(async () => {
    try {
      const [loadedUser, openWorkout] = await Promise.all([api.getUser(userId), api.getOpenWorkout(userId)]);
      replace(openWorkout);
      setUser(loadedUser);
      setError(null);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 404) onEnd();
      else setError((reason as Error).message);
    }
  }, [userId, replace, onEnd]);

  useEffect(() => void load(), [load]);

  // Gleicht die Zeit ab, z. B. nachdem das Tablet geschlafen hat oder der Server neu gestartet ist.
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') {
        api.getOpenWorkout(userId).then(syncFrom, () => undefined);
      }
    };
    const interval = setInterval(sync, SYNC_MS);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [userId, syncFrom]);

  /** Speichert zuerst offene Eingaben und führt dann die Aktion aus. */
  const run = async (action: () => Promise<void>, { needsSave = true } = {}) => {
    try {
      if (needsSave) await flush();
      await action();
      setError(null);
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  const finish = (current: Workout) =>
    run(async () => {
      setSummary(await api.completeWorkout(userId, current.id));
      setDialog(null);
      replace(null);
    });

  const discard = (current: Workout) =>
    run(async () => {
      await api.deleteWorkout(userId, current.id);
      setDialog(null);
      replace(null);
    }, { needsSave: false });

  /** Bleibt nur dann auf der Seite, wenn eine Eingabe noch auf den Server wartet. */
  const leave = async () => {
    try {
      await flush();
    } catch (reason) {
      if (reason instanceof ApiError && reason.isTemporary) return;
    }
    onEnd();
  };

  if (!user) {
    return (
      <main className="grid h-full place-content-center gap-4 p-6 text-center">
        {error ? <ErrorNote>{error}</ErrorNote> : <p className="text-muted">Profil wird geladen …</p>}
        {error && <Button onClick={() => void load()}>Erneut versuchen</Button>}
        {error && <Button variant="ghost" onClick={onEnd}>Zurück zur Benutzerübersicht</Button>}
      </main>
    );
  }

  return (
    <div className="flex h-full">
      <aside className="flex w-56 shrink-0 flex-col gap-3 overflow-y-auto border-r border-line bg-panel p-3">
        <button
          type="button"
          onClick={() => setDialog('profile')}
          aria-label={`Profil von ${user.name} bearbeiten`}
          className="flex items-center gap-3 rounded-xl p-2 text-left active:bg-raised"
        >
          <Avatar user={user} />
          <span className="min-w-0 truncate text-lg font-bold">{user.name}</span>
        </button>
        <nav className="flex flex-col gap-1">
          {NAVIGATION.map(({ view: target, label, Icon }) => (
            <button
              key={target}
              type="button"
              aria-current={view === target ? 'page' : undefined}
              onClick={() => setView(target)}
              className={`flex h-13 items-center gap-3 rounded-xl px-4 text-lg font-semibold ${view === target ? 'bg-raised text-accent' : 'text-muted active:bg-raised'}`}
            >
              <Icon /> {label}
            </button>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          {workout && (
            <>
              {view !== 'workout' && <WorkoutClock workout={workout} syncedAt={draft.syncedAt} className="text-center text-3xl" />}
              <Button variant="primary" className="min-h-14 px-2!" onClick={() => setDialog('finish')}>
                <CheckCheck /> Training beenden
              </Button>
            </>
          )}
          <Button variant={workout ? 'ghost' : 'secondary'} className="px-2! text-sm" onClick={() => void leave()}>
            <LogOut className="size-5 shrink-0" /> {workout ? 'Benutzer wechseln' : 'Zurück zur Benutzerübersicht'}
          </Button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-6">
        <div className="mx-auto max-w-5xl">
          {(error || draft.saveError) && (
            <div className="mb-4">
              <ErrorNote>{draft.saveError ?? error}</ErrorNote>
            </div>
          )}
          {view === 'workout' && (
            <WorkoutPage
              userId={userId}
              draft={draft}
              onStart={(title) => run(async () => replace(await api.startWorkout(userId, title)))}
              onPause={(current) => run(async () => syncTime(await api.pauseWorkout(userId, current.id)))}
              onResume={(current) => run(async () => syncTime(await api.resumeWorkout(userId, current.id)))}
              onDiscard={discard}
            />
          )}
          {view === 'exercises' && <ExercisesPage />}
          {view === 'history' && (
            <HistoryPage
              userId={userId}
              onReopen={(id) =>
                run(async () => {
                  replace(await api.reopenWorkout(userId, id));
                  setView('workout');
                })
              }
            />
          )}
          {view === 'achievements' && <AchievementsPage user={user} />}
        </div>
      </main>

      {dialog === 'profile' && (
        <UserForm
          user={user}
          onSaved={(saved) => {
            setUser(saved);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'finish' && workout && (
        <FinishDialog workout={workout} error={error} onFinish={() => finish(workout)} onDiscard={() => discard(workout)} onClose={() => setDialog(null)} />
      )}
      {summary && <WorkoutSummary summary={summary} onClose={onEnd} />}
    </div>
  );
};

interface FinishDialogProps {
  workout: Workout;
  error: string | null;
  onFinish: () => void;
  onDiscard: () => void;
  onClose: () => void;
}

const FinishDialog = ({ workout, error, onFinish, onDiscard, onClose }: FinishDialogProps) => {
  const performed = countPerformedSets(workout);
  const open = countOpenSets(workout);
  return (
    <Modal title="Training beenden?" onClose={onClose}>
      {performed === 0 ? (
        <p>Es ist noch kein Satz abgehakt. Ein leeres Workout wird nicht gespeichert.</p>
      ) : (
        <p>{performed} {performed === 1 ? 'Satz' : 'Sätze'} abgeschlossen.</p>
      )}
      {performed > 0 && open > 0 && (
        <p className="rounded-xl bg-warning/15 px-4 py-3 text-warning">
          {open === 1 ? '1 Satz ist' : `${open} Sätze sind`} noch nicht abgehakt und {open === 1 ? 'zählt' : 'zählen'} nicht zum
          Training. In der Historie kannst du das später nachholen.
        </p>
      )}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-3">
        <Button className="flex-1" onClick={onClose}>Weiter trainieren</Button>
        {performed > 0 ? (
          <Button variant="primary" className="flex-1" onClick={onFinish}>Beenden und speichern</Button>
        ) : (
          <Button variant="danger" className="flex-1" onClick={onDiscard}>Workout verwerfen</Button>
        )}
      </div>
    </Modal>
  );
};
