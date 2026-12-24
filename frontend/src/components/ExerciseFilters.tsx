import type { Exercise } from '../../../shared/types';
import { EXERCISE_TYPES } from './ExerciseForm';
import { Select, TextInput } from './ui';

export const NO_FILTER = { search: '', muscleGroup: '', type: '' };
type Filter = typeof NO_FILTER;

export const filterExercises = (exercises: Exercise[], { search, muscleGroup, type }: Filter): Exercise[] =>
  exercises.filter(
    (exercise) =>
      exercise.name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!muscleGroup || exercise.muscleGroup === muscleGroup) &&
      (!type || exercise.type === type)
  );

interface ExerciseFiltersProps {
  exercises: Exercise[];
  filter: Filter;
  onChange: (filter: Filter) => void;
}

export const ExerciseFilters = ({ exercises, filter, onChange }: ExerciseFiltersProps) => {
  const muscleGroups = [...new Set(exercises.map((exercise) => exercise.muscleGroup))].sort((a, b) => a.localeCompare(b, 'de'));
  return (
    <div className="flex shrink-0 gap-2">
      <TextInput
        type="search"
        placeholder="Suchen"
        aria-label="Übung suchen"
        value={filter.search}
        onChange={(event) => onChange({ ...filter, search: event.target.value })}
      />
      <Select aria-label="Muskelgruppe" value={filter.muscleGroup} onChange={(event) => onChange({ ...filter, muscleGroup: event.target.value })}>
        <option value="">Alle Muskelgruppen</option>
        {muscleGroups.map((group) => <option key={group}>{group}</option>)}
      </Select>
      <Select aria-label="Übungstyp" value={filter.type} onChange={(event) => onChange({ ...filter, type: event.target.value })}>
        <option value="">Alle Typen</option>
        {EXERCISE_TYPES.map(({ value, label }) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </Select>
    </div>
  );
};
