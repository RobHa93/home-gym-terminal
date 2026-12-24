import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import type { User } from '../../../shared/types';
import { api } from '../api/client';
import { Button, ErrorNote, Field, Modal, Select, TextInput } from './ui';

const COLORS = ['#a3e635', '#38bdf8', '#fb923c', '#f472b6', '#c084fc', '#facc15', '#2dd4bf', '#f87171'];
const GOALS = [1, 2, 3, 4, 5, 6, 7];

interface UserFormProps {
  user?: User;
  usedColors?: string[];
  onSaved: (user: User) => void;
  onClose: () => void;
}

export const UserForm = ({ user, usedColors = [], onSaved, onClose }: UserFormProps) => {
  const [name, setName] = useState(user?.name ?? '');
  const [color, setColor] = useState(user?.color ?? COLORS.find((option) => !usedColors.includes(option)) ?? COLORS[0]);
  const [weeklyGoal, setWeeklyGoal] = useState(user ? user.weeklyGoal : 3);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const input = { name, color, weeklyGoal };
    try {
      onSaved(await (user ? api.updateUser(user.id, input) : api.createUser(input)));
    } catch (reason) {
      setError((reason as Error).message);
    }
  };

  return (
    <Modal title={user ? 'Profil bearbeiten' : 'Neues Profil'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Name">
          <TextInput autoFocus maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm text-muted">Profilfarbe</legend>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-label={`Farbe ${index + 1}`}
                aria-pressed={option === color}
                onClick={() => setColor(option)}
                className="grid size-12 place-items-center rounded-full text-black"
                style={{ backgroundColor: option }}
              >
                {option === color && <Check />}
              </button>
            ))}
          </div>
        </fieldset>
        <Field label="Wochenziel">
          <Select value={weeklyGoal ?? ''} onChange={(event) => setWeeklyGoal(event.target.value ? Number(event.target.value) : null)}>
            <option value="">Kein Ziel</option>
            {GOALS.map((goal) => (
              <option key={goal} value={goal}>
                {goal} {goal === 1 ? 'Trainingstag' : 'Trainingstage'} pro Woche
              </option>
            ))}
          </Select>
        </Field>
        <ErrorNote>{error}</ErrorNote>
        <Button type="submit" variant="primary" disabled={!name.trim()}>
          Speichern
        </Button>
      </form>
    </Modal>
  );
};
