import { useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Play, Trash2 } from 'lucide-react';
import type { Workout } from '../../../shared/types';
import { api } from '../api/client';
import { NumberField } from '../components/NumberField';
import { Button, EmptyNote, ErrorNote, Field, Modal, PageTitle, TextInput } from '../components/ui';
import { WorkoutEditor } from '../components/WorkoutEditor';
import { useWorkoutDraft } from '../hooks/useWorkoutDraft';
import { formatDate, formatDuration, formatSet, toLocalInput } from '../utils/format';

interface WorkoutDetailProps {
  userId: string;
  workoutId: string;
  onReopen: () => void;
  onClose: () => void;
}

export const WorkoutDetail = ({ userId, workoutId, onReopen, onClose }: WorkoutDetailProps) => {
  const { workout, replace, change, flush, saveError } = useWorkoutDraft(userId);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getWorkout(userId, workoutId).then(replace, (reason: Error) => setError(reason.message));
  }, [userId, workoutId, replace]);

  const run = async (action: () => Promise<void> | void) => {
    try {
      await action();
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  const back = <Button onClick={onClose}><ArrowLeft /> Zurück</Button>;
  if (!workout) return <div className="flex flex-col items-start gap-4">{back}<ErrorNote>{error}</ErrorNote></div>;

  return (
    <>
      <PageTitle title={isEditing ? 'Workout bearbeiten' : workout.title}>
        {isEditing ? (
          <Button variant="primary" onClick={() => run(async () => {
            await flush();
            setIsEditing(false);
          })}>Fertig</Button>
        ) : (
          <>
            {back}
            <Button onClick={() => setIsEditing(true)}><Pencil /> Bearbeiten</Button>
            <Button onClick={onReopen}><Play /> Fortsetzen</Button>
            <Button variant="danger" aria-label="Workout löschen" onClick={() => setIsDeleting(true)}><Trash2 /></Button>
          </>
        )}
      </PageTitle>
      <div className="mb-4 empty:hidden"><ErrorNote>{saveError ?? error}</ErrorNote></div>

      {isEditing ? (
        <div className="flex flex-col gap-4">
          <div className="flex gap-3">
            <Field label="Name">
              <TextInput className="h-14" maxLength={60} value={workout.title} onChange={(event) => change((current) => ({ ...current, title: event.target.value }))} />
            </Field>
            <Field label="Beginn">
              <StartField value={workout.startedAt} onChange={(startedAt) => change((current) => ({ ...current, startedAt }))} />
            </Field>
            <div className="flex w-40 flex-col gap-1.5 text-sm text-muted">
              Trainingsdauer
              <NumberField
                label="Trainingsdauer" unit="min" step={5} max={1440}
                value={Math.round(workout.activeSeconds / 60)}
                onChange={(minutes) => change((current) => ({ ...current, activeSeconds: (minutes ?? 0) * 60 }))}
              />
            </div>
          </div>
          <WorkoutEditor userId={userId} workout={workout} onChange={change} />
        </div>
      ) : (
        <ReadOnlyWorkout workout={workout} />
      )}

      {isDeleting && (
        <Modal title="Workout löschen?" onClose={() => setIsDeleting(false)}>
          <p className="text-muted">Das Workout wird endgültig gelöscht. XP, Rekorde und Badges werden neu berechnet.</p>
          <Button
            variant="danger"
            onClick={() => run(async () => {
              await api.deleteWorkout(userId, workoutId);
              onClose();
            })}
          >
            Endgültig löschen
          </Button>
        </Modal>
      )}
    </>
  );
};

/** Übernimmt das Datum erst beim Verlassen des Feldes, nicht schon halb getippt. */
const StartField = ({ value, onChange }: { value: string; onChange: (iso: string) => void }) => {
  const [text, setText] = useState(toLocalInput(value));
  const commit = () => {
    const date = new Date(text);
    if (date.getFullYear() >= 2000 && date.getFullYear() < 2100) onChange(date.toISOString());
    else setText(toLocalInput(value));
  };
  return <TextInput type="datetime-local" className="h-14" value={text} onChange={(event) => setText(event.target.value)} onBlur={commit} />;
};

const ReadOnlyWorkout = ({ workout }: { workout: Workout }) => (
  <>
    <p className="mb-4 text-lg text-muted">{formatDate(workout.startedAt)} · {formatDuration(workout.activeSeconds)}</p>
    {workout.exercises.length === 0 && <EmptyNote>Dieses Workout enthält keine Übungen.</EmptyNote>}
    <div className="grid grid-cols-2 gap-3">
      {workout.exercises.map((entry) => (
        <section key={entry.id} className="rounded-2xl bg-panel p-4">
          <h2 className="mb-2 text-lg font-bold">{entry.name}</h2>
          <ol className="flex flex-col gap-1.5">
            {entry.sets.map((set, index) => (
              <li key={set.id} className={`flex gap-3 ${set.completed ? '' : 'text-muted'}`}>
                <span className="w-5 text-muted">{index + 1}</span>
                <span>
                  {formatSet({ ...set, reps: set.reps ?? 0 }, entry.type)}
                  {set.setType === 'warmup' && <span className="text-warning"> Warm-up</span>}
                  {!set.completed && ' (nicht abgehakt)'}
                  {set.notes && <span className="block text-sm text-muted">{set.notes}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  </>
);
