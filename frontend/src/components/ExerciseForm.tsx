import { useState, type FormEvent } from 'react';
import type { Exercise, ExerciseType } from '../../../shared/types';
import { api, type ExerciseInput } from '../api/client';
import { useLoad } from '../hooks/useLoad';
import { ExerciseImage } from './ExerciseImage';
import { Button, ErrorNote, Field, Modal, Select, TextInput } from './ui';

export const EXERCISE_TYPES: { value: ExerciseType; label: string }[] = [
  { value: 'strength', label: 'Krafttraining' },
  { value: 'bodyweight', label: 'Körpergewicht' },
  { value: 'cardio', label: 'Cardio' },
];

const EQUIPMENT = ['Kurzhantel', 'Langhantel', 'Kabelzug', 'Maschine', 'Trainingsbank', 'Körpergewicht', 'Laufband', 'Rudergerät', 'Sonstiges'];
const MUSCLE_GROUPS = ['Bauch', 'Beine', 'Bizeps', 'Brust', 'Cardio', 'Ganzkörper', 'Rücken', 'Schultern', 'Trizeps', 'Waden'];

interface ExerciseFormProps {
  exercise?: Exercise;
  initialName?: string;
  onSaved: (exercise: Exercise) => void;
  onClose: () => void;
}

export const ExerciseForm = ({ exercise, initialName = '', onSaved, onClose }: ExerciseFormProps) => {
  const [input, setInput] = useState<ExerciseInput>(
    exercise ?? { name: initialName, muscleGroup: 'Brust', equipment: 'Kurzhantel', type: 'strength', notes: '', image: '', isActive: true }
  );
  const [error, setError] = useState<string | null>(null);
  const { data: images } = useLoad(api.getExerciseImages);
  const imageOptions = [...new Set([...(images ?? []), input.image])].filter(Boolean).sort();
  const patch = (changes: Partial<ExerciseInput>) => setInput((current) => ({ ...current, ...changes }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      onSaved(await (exercise ? api.updateExercise(exercise.id, input) : api.createExercise(input)));
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  return (
    <Modal title={exercise ? 'Übung bearbeiten' : 'Neue Übung'} onClose={onClose} className="max-w-2xl">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex gap-3">
          <Field label="Name">
            <TextInput autoFocus maxLength={60} value={input.name} onChange={(event) => patch({ name: event.target.value })} />
          </Field>
          <Field label="Übungstyp">
            <Select value={input.type} onChange={(event) => patch({ type: event.target.value as ExerciseType })}>
              {EXERCISE_TYPES.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="flex gap-3">
          <Field label="Muskelgruppe">
            <Select value={input.muscleGroup} onChange={(event) => patch({ muscleGroup: event.target.value })}>
              {MUSCLE_GROUPS.map((group) => <option key={group}>{group}</option>)}
            </Select>
          </Field>
          <Field label="Equipment">
            <Select value={input.equipment} onChange={(event) => patch({ equipment: event.target.value })}>
              {EQUIPMENT.map((item) => <option key={item}>{item}</option>)}
            </Select>
          </Field>
        </div>
        <div className="flex items-end gap-3">
          <ExerciseImage exercise={input} className="size-20" />
          <Field label="Bild (Dateien aus images/exercises)">
            <Select value={input.image} onChange={(event) => patch({ image: event.target.value })}>
              <option value="">Kein Bild</option>
              {imageOptions.map((file) => (
                <option key={file} value={file}>{file}{images && !images.includes(file) && ' (Datei fehlt noch)'}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notiz (optional)">
          <TextInput maxLength={500} value={input.notes} onChange={(event) => patch({ notes: event.target.value })} />
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" variant="primary" disabled={!input.name.trim()}>
          Speichern
        </Button>
      </form>
    </Modal>
  );
};
