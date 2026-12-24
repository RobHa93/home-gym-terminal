import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { Exercise } from '../../../shared/types';
import { api } from '../api/client';
import { useLoad } from '../hooks/useLoad';
import { ExerciseFilters, filterExercises, NO_FILTER } from './ExerciseFilters';
import { ExerciseForm } from './ExerciseForm';
import { ExerciseImage } from './ExerciseImage';
import { Button, EmptyNote, ErrorNote, Modal } from './ui';

interface ExercisePickerProps {
  excludedIds: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
}

export const ExercisePicker = ({ excludedIds, onPick, onClose }: ExercisePickerProps) => {
  const { data: exercises, error } = useLoad(api.getExercises);
  const [filter, setFilter] = useState(NO_FILTER);
  const [isCreating, setIsCreating] = useState(false);

  if (isCreating) return <ExerciseForm initialName={filter.search} onSaved={onPick} onClose={() => setIsCreating(false)} />;

  const available = (exercises ?? []).filter(({ id, isActive }) => isActive && !excludedIds.includes(id));
  const visible = filterExercises(available, filter);

  return (
    <Modal title="Übung hinzufügen" onClose={onClose} className="max-w-3xl">
      <ExerciseFilters exercises={available} filter={filter} onChange={setFilter} />
      <ErrorNote>{error}</ErrorNote>
      <div className="grid min-h-40 grid-cols-2 content-start gap-2 overflow-y-auto">
        {visible.map((exercise) => (
          <button
            key={exercise.id}
            type="button"
            onClick={() => onPick(exercise)}
            className="flex items-center gap-3 rounded-xl bg-raised p-2 text-left active:bg-line"
          >
            <ExerciseImage exercise={exercise} />
            <span className="min-w-0">
              <span className="block font-semibold">{exercise.name}</span>
              <span className="text-sm text-muted">{exercise.muscleGroup} · {exercise.equipment}</span>
            </span>
          </button>
        ))}
        {exercises && visible.length === 0 && (
          <div className="col-span-2"><EmptyNote>Keine passende Übung gefunden.</EmptyNote></div>
        )}
      </div>
      <Button className="shrink-0" onClick={() => setIsCreating(true)}>
        <Plus /> Neue Übung erstellen
      </Button>
    </Modal>
  );
};
