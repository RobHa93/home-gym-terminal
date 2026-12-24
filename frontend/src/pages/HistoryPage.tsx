import { lazy, Suspense, useState } from 'react';
import { ChevronRight, Trophy } from 'lucide-react';
import { api } from '../api/client';
import { EmptyNote, ErrorNote, PageTitle, Segments } from '../components/ui';
import { useLoad } from '../hooks/useLoad';
import { formatDate, formatDuration } from '../utils/format';
import { WorkoutDetail } from './WorkoutDetail';

// Die Diagrammbibliothek wird erst geladen, wenn sie gebraucht wird.
const ExerciseProgress = lazy(() => import('./ExerciseProgress'));

interface HistoryPageProps {
  userId: string;
  onReopen: (workoutId: string) => void;
}

export const HistoryPage = ({ userId, onReopen }: HistoryPageProps) => {
  const { data: workouts, error, reload } = useLoad(() => api.getWorkouts(userId));
  const [tab, setTab] = useState<'workouts' | 'progress'>('workouts');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (selectedId) {
    return (
      <WorkoutDetail
        userId={userId}
        workoutId={selectedId}
        onReopen={() => onReopen(selectedId)}
        onClose={() => {
          setSelectedId(null);
          reload();
        }}
      />
    );
  }

  return (
    <>
      <PageTitle title="Historie">
        <Segments
          options={[{ value: 'workouts', label: 'Workouts' }, { value: 'progress', label: 'Fortschritt' }]}
          value={tab}
          onChange={setTab}
        />
      </PageTitle>
      <ErrorNote>{error}</ErrorNote>
      {workouts?.length === 0 && <EmptyNote>Noch keine abgeschlossenen Workouts.</EmptyNote>}
      {tab === 'progress' && workouts && workouts.length > 0 && (
        <Suspense fallback={<p className="text-muted">Wird geladen …</p>}>
          <ExerciseProgress userId={userId} exerciseIds={[...new Set(workouts.flatMap((workout) => workout.exerciseIds))]} />
        </Suspense>
      )}
      {tab === 'workouts' && (
        <div className="flex flex-col gap-2">
          {workouts?.map((workout) => (
            <button
              key={workout.id}
              type="button"
              onClick={() => setSelectedId(workout.id)}
              className="flex min-h-18 items-center gap-4 rounded-xl bg-panel px-4 py-3 text-left active:bg-raised"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold">{workout.title}</span>
                <span className="text-muted">{formatDate(workout.startedAt)}</span>
              </span>
              {workout.recordCount > 0 && (
                <span className="flex items-center gap-1.5 text-warning" aria-label={`${workout.recordCount} Rekorde`}>
                  <Trophy className="size-5" /> {workout.recordCount}
                </span>
              )}
              <span className="text-right text-muted">
                <span className="block text-ink">{formatDuration(workout.activeSeconds)}</span>
                {workout.exerciseIds.length} {workout.exerciseIds.length === 1 ? 'Übung' : 'Übungen'}, {workout.setCount} {workout.setCount === 1 ? 'Satz' : 'Sätze'}
              </span>
              <ChevronRight className="text-muted" />
            </button>
          ))}
        </div>
      )}
    </>
  );
};
