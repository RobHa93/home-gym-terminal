import { useState } from 'react';
import { Check, MessageSquare, Plus, Trash2 } from 'lucide-react';
import type { ExerciseType, Workout, WorkoutExercise, WorkoutSet } from '../../../shared/types';
import { addExercise, addSet, isSetFilled, removeExercise, removeSet, updateSet } from '../../../shared/workout';
import { api } from '../api/client';
import { useLoad } from '../hooks/useLoad';
import { formatSet, formatShortDate } from '../utils/format';
import { ExerciseImage } from './ExerciseImage';
import { ExercisePicker } from './ExercisePicker';
import { NumberField } from './NumberField';
import { Button, Modal, TextInput } from './ui';

interface WorkoutEditorProps {
  userId: string;
  workout: Workout;
  onChange: (update: (workout: Workout) => Workout) => void;
  onSetCompleted?: () => void;
}

/** Bearbeitet Übungen und Sätze, sowohl im laufenden Training als auch in der Historie. */
export const WorkoutEditor = ({ userId, workout, onChange, onSetCompleted }: WorkoutEditorProps) => {
  const [isPicking, setIsPicking] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      {workout.exercises.map((entry) => (
        <ExerciseCard
          key={entry.id}
          userId={userId}
          startedAt={workout.startedAt}
          entry={entry}
          onAddSet={(lastSets) => onChange((current) => addSet(current, entry.id, lastSets))}
          onUpdateSet={(setId, patch) => {
            onChange((current) => updateSet(current, entry.id, setId, patch));
            if (patch.completed) onSetCompleted?.();
          }}
          onRemoveSet={(setId) => onChange((current) => removeSet(current, entry.id, setId))}
          onRemove={() => onChange((current) => removeExercise(current, entry.id))}
        />
      ))}
      <Button className="min-h-14 border border-dashed border-line bg-transparent!" onClick={() => setIsPicking(true)}>
        <Plus /> Übung hinzufügen
      </Button>
      {isPicking && (
        <ExercisePicker
          excludedIds={workout.exercises.map((entry) => entry.exerciseId)}
          onPick={(exercise) => {
            onChange((current) => addExercise(current, exercise));
            setIsPicking(false);
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  );
};

interface ExerciseCardProps {
  userId: string;
  startedAt: string;
  entry: WorkoutExercise;
  onAddSet: (lastSets: WorkoutSet[]) => void;
  onUpdateSet: (setId: string, patch: Partial<WorkoutSet>) => void;
  onRemoveSet: (setId: string) => void;
  onRemove: () => void;
}

const ExerciseCard = ({ userId, startedAt, entry, onAddSet, onUpdateSet, onRemoveSet, onRemove }: ExerciseCardProps) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const { data: sessions } = useLoad(() => api.getExerciseSessions(userId, entry.exerciseId), entry.exerciseId);
  const last = sessions?.find((session) => session.startedAt < startedAt);

  return (
    <section aria-label={entry.name} className="rounded-2xl bg-panel p-4">
      <div className="mb-3 flex items-center gap-3">
        <ExerciseImage exercise={entry} className="size-16" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold">{entry.name}</h2>
          {last && (
            <p className="mt-1 text-muted">
              Letztes Training ({formatShortDate(last.startedAt)}): {last.sets.map((set) => formatSet(set, entry.type)).join('  |  ')}
            </p>
          )}
        </div>
        <Button variant="ghost" className="w-12 px-0!" aria-label={`${entry.name} entfernen`} onClick={() => (entry.sets.length > 0 ? setIsConfirming(true) : onRemove())}>
          <Trash2 className="size-5" />
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {entry.sets.map((set, index) => (
          <SetRow
            key={set.id}
            number={index + 1}
            set={set}
            type={entry.type}
            onUpdate={(patch) => onUpdateSet(set.id, patch)}
            onRemove={() => onRemoveSet(set.id)}
          />
        ))}
      </div>
      <Button className="mt-3 w-full" onClick={() => onAddSet(last?.sets ?? [])}>
        <Plus /> Satz hinzufügen
      </Button>

      {isConfirming && (
        <Modal title={`${entry.name} entfernen?`} onClose={() => setIsConfirming(false)}>
          <p className="text-muted">Alle erfassten Sätze dieser Übung gehen in diesem Workout verloren.</p>
          <Button variant="danger" onClick={onRemove}>Entfernen</Button>
        </Modal>
      )}
    </section>
  );
};

interface SetRowProps {
  number: number;
  set: WorkoutSet;
  type: ExerciseType;
  onUpdate: (patch: Partial<WorkoutSet>) => void;
  onRemove: () => void;
}

const SetRow = ({ number, set, type, onUpdate, onRemove }: SetRowProps) => {
  const [isEditingNote, setIsEditingNote] = useState(false);
  const isWarmup = set.setType === 'warmup';
  const isDone = set.completed && isSetFilled(set, type);

  return (
    <div className={`rounded-xl p-2 ${isDone ? 'bg-accent/10' : 'bg-raised/40'}`}>
      <div className="flex items-center gap-2">
        {type === 'cardio' ? (
          <span className="w-14 text-center text-lg font-semibold text-muted">{number}</span>
        ) : (
          <button
            type="button"
            aria-label={`Satz ${number}: ${isWarmup ? 'Aufwärmsatz' : 'regulärer Satz'}, umschalten`}
            onClick={() => onUpdate({ setType: isWarmup ? 'normal' : 'warmup' })}
            className={`h-14 w-14 shrink-0 rounded-xl text-lg font-semibold leading-tight active:bg-raised ${isWarmup ? 'text-warning' : 'text-muted'}`}
          >
            {number}
            {isWarmup && <span className="block text-xs">Warm-up</span>}
          </button>
        )}
        <div className="grid flex-1 grid-cols-2 gap-2">
          {type === 'cardio' ? (
            <>
              <NumberField
                label="Dauer" unit="min" max={1440} allowDecimals
                value={set.durationSeconds === null ? null : set.durationSeconds / 60}
                onChange={(value) => onUpdate({ durationSeconds: value === null ? null : Math.round(value * 60) })}
              />
              <NumberField label="Distanz" unit="km" step={0.5} allowDecimals value={set.distanceKm} onChange={(distanceKm) => onUpdate({ distanceKm })} />
            </>
          ) : (
            <>
              <NumberField
                label={type === 'bodyweight' ? 'Zusatzgewicht' : 'Gewicht'} unit="kg" step={2.5} allowDecimals
                value={set.weightKg}
                onChange={(weightKg) => onUpdate({ weightKg })}
              />
              <NumberField label="Wiederholungen" unit="Wdh." value={set.reps} onChange={(reps) => onUpdate({ reps })} />
            </>
          )}
        </div>
        <button
          type="button"
          aria-label={isDone ? `Satz ${number} wieder öffnen` : `Satz ${number} abschliessen`}
          aria-pressed={isDone}
          disabled={!isSetFilled(set, type)}
          onClick={() => onUpdate({ completed: !isDone })}
          className={`grid h-14 w-16 shrink-0 place-items-center rounded-xl disabled:opacity-30 ${isDone ? 'bg-accent text-black' : 'border-2 border-line text-muted'}`}
        >
          <Check strokeWidth={3} />
        </button>
        <Button variant="ghost" className={`w-12 px-0! ${set.notes ? 'text-accent!' : ''}`} aria-label={`Notiz zu Satz ${number}`} onClick={() => setIsEditingNote(!isEditingNote)}>
          <MessageSquare className="size-5" />
        </Button>
        <Button variant="ghost" className="w-12 px-0!" aria-label={`Satz ${number} entfernen`} onClick={onRemove}>
          <Trash2 className="size-5" />
        </Button>
      </div>
      {isEditingNote ? (
        <TextInput autoFocus className="mt-2" placeholder="Notiz" maxLength={300} value={set.notes} onChange={(event) => onUpdate({ notes: event.target.value })} />
      ) : (
        set.notes && <p className="mt-2 px-2 text-muted">{set.notes}</p>
      )}
    </div>
  );
};
