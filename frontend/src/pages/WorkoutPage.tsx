import { useState } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import type { Workout } from '../../../shared/types';
import { countPerformedSets } from '../../../shared/workout';
import { Button, Modal, TextInput } from '../components/ui';
import { useNow, WorkoutClock } from '../components/WorkoutClock';
import { WorkoutEditor } from '../components/WorkoutEditor';
import type { WorkoutDraft } from '../hooks/useWorkoutDraft';
import { formatTimer } from '../utils/format';

interface WorkoutPageProps {
  userId: string;
  draft: WorkoutDraft;
  onStart: (title: string) => void;
  onPause: (workout: Workout) => void;
  onResume: (workout: Workout) => void;
  onDiscard: (workout: Workout) => void;
}

export const WorkoutPage = ({ userId, draft, onStart, onPause, onResume, onDiscard }: WorkoutPageProps) => {
  const [title, setTitle] = useState('');
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [restStartedAt, setRestStartedAt] = useState<number | null>(null);
  const { workout } = draft;

  if (!workout) {
    return (
      <form
        className="mx-auto flex max-w-md flex-col gap-4 pt-[12vh] text-center"
        onSubmit={(event) => {
          event.preventDefault();
          onStart(title);
          setTitle('');
        }}
      >
        <h1 className="text-3xl font-bold">Bereit?</h1>
        <TextInput
          className="h-14 text-center"
          aria-label="Workout-Name"
          placeholder="Name (optional), z. B. Oberkörper"
          maxLength={60}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <Button type="submit" variant="primary" className="min-h-18 text-xl">
          <Play /> Workout starten
        </Button>
      </form>
    );
  }

  const isPaused = workout.status === 'paused';
  const performedSets = countPerformedSets(workout);
  return (
    <>
      <header className="sticky -top-6 z-10 -mx-2 mb-4 flex items-center gap-3 bg-ground px-2 py-3">
        <TextInput
          aria-label="Workout-Name"
          className="flex-1 border-transparent! px-2! text-2xl! font-bold"
          maxLength={60}
          value={workout.title}
          onChange={(event) => draft.change((current) => ({ ...current, title: event.target.value }))}
        />
        {restStartedAt !== null && !isPaused && <RestClock key={restStartedAt} startedAt={restStartedAt} />}
        <WorkoutClock workout={workout} syncedAt={draft.syncedAt} className="text-3xl" />
        {isPaused ? (
          <Button variant="primary" onClick={() => onResume(workout)}><Play /> Fortsetzen</Button>
        ) : (
          <Button onClick={() => onPause(workout)}><Pause /> Pause</Button>
        )}
        <Button variant="ghost" className="w-12 px-0!" aria-label="Workout verwerfen" onClick={() => setIsDiscarding(true)}>
          <Trash2 className="size-5" />
        </Button>
      </header>
      {isPaused && (
        <p className="mb-4 rounded-xl bg-warning/15 px-4 py-3 text-warning">
          Das Workout ist pausiert. Die Trainingszeit läuft erst nach dem Fortsetzen weiter.
        </p>
      )}

      <WorkoutEditor userId={userId} workout={workout} onChange={draft.change} onSetCompleted={() => setRestStartedAt(Date.now())} />

      {isDiscarding && (
        <Modal title="Workout verwerfen?" onClose={() => setIsDiscarding(false)}>
          <p className="text-muted">
            {performedSets > 0
              ? `Das gesamte Workout mit ${performedSets} abgeschlossenen ${performedSets === 1 ? 'Satz' : 'Sätzen'} wird endgültig gelöscht.`
              : 'Das Workout wird nicht gespeichert.'}
          </p>
          <Button
            variant="danger"
            onClick={() => {
              setIsDiscarding(false);
              onDiscard(workout);
            }}
          >
            Endgültig verwerfen
          </Button>
        </Modal>
      )}
    </>
  );
};

const RestClock = ({ startedAt }: { startedAt: number }) => {
  const now = useNow(true);
  return <span className="text-lg text-muted tabular-nums">Satzpause {formatTimer((now - startedAt) / 1000)}</span>;
};
