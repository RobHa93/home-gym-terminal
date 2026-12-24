import { useState } from 'react';
import { Dumbbell, HeartPulse, PersonStanding } from 'lucide-react';
import type { Exercise, ExerciseType } from '../../../shared/types';

const FALLBACK_ICONS: Record<ExerciseType, typeof Dumbbell> = {
  strength: Dumbbell,
  bodyweight: PersonStanding,
  cardio: HeartPulse,
};

interface ExerciseImageProps {
  exercise: Pick<Exercise, 'image' | 'type'>;
  className?: string;
}

/** Bild der Übung oder ein Symbol, wenn keines hinterlegt ist oder die Datei fehlt. */
export const ExerciseImage = ({ exercise, className = 'size-14' }: ExerciseImageProps) => {
  const [missing, setMissing] = useState('');
  const { image, type } = exercise;

  if (!image || image === missing) {
    const Icon = FALLBACK_ICONS[type];
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center rounded-xl bg-ground text-muted ${className}`}>
        <Icon className="size-1/2" />
      </span>
    );
  }
  return (
    <img
      src={`/images/exercises/${image}`}
      alt=""
      loading="lazy"
      onError={() => setMissing(image)}
      className={`shrink-0 rounded-xl bg-ground object-cover ${className}`}
    />
  );
};
