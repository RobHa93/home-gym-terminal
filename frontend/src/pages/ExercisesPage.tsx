import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import type { Exercise } from '../../../shared/types';
import { api } from '../api/client';
import { ExerciseFilters, filterExercises, NO_FILTER } from '../components/ExerciseFilters';
import { ExerciseForm } from '../components/ExerciseForm';
import { ExerciseImage } from '../components/ExerciseImage';
import { Button, EmptyNote, ErrorNote, PageTitle } from '../components/ui';
import { useLoad } from '../hooks/useLoad';

export const ExercisesPage = () => {
  const { data: exercises, error, reload } = useLoad(api.getExercises);
  const [filter, setFilter] = useState(NO_FILTER);
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const toggleActive = async ({ id, ...exercise }: Exercise) => {
    try {
      await api.updateExercise(id, { ...exercise, isActive: !exercise.isActive });
      setToggleError(null);
      reload();
    } catch (reason) {
      setToggleError((reason as Error).message);
    }
  };

  const visible = filterExercises(exercises ?? [], filter);
  return (
    <>
      <PageTitle title="Übungen">
        <Button variant="primary" onClick={() => setEditing('new')}><Plus /> Neue Übung</Button>
      </PageTitle>
      <ExerciseFilters exercises={exercises ?? []} filter={filter} onChange={setFilter} />
      <div className="mt-4 flex flex-col gap-2">
        <ErrorNote>{toggleError ?? error}</ErrorNote>
        {visible.map((exercise) => (
          <div key={exercise.id} className="flex items-center gap-3 rounded-xl bg-panel p-2">
            <ExerciseImage exercise={exercise} />
            <div className={`min-w-0 flex-1 ${exercise.isActive ? '' : 'opacity-50'}`}>
              <p className="font-semibold">{exercise.name}{!exercise.isActive && ' (deaktiviert)'}</p>
              <p className="truncate text-sm text-muted">
                {[exercise.muscleGroup, exercise.equipment, exercise.notes].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Button variant="ghost" onClick={() => void toggleActive(exercise)}>
              {exercise.isActive ? 'Deaktivieren' : 'Aktivieren'}
            </Button>
            <Button className="w-12 px-0!" aria-label={`${exercise.name} bearbeiten`} onClick={() => setEditing(exercise)}>
              <Pencil className="size-5" />
            </Button>
          </div>
        ))}
        {exercises && visible.length === 0 && <EmptyNote>Keine passende Übung gefunden.</EmptyNote>}
      </div>
      {editing && (
        <ExerciseForm
          exercise={editing === 'new' ? undefined : editing}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
};
