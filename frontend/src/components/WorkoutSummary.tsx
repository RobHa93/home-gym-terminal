import { Trophy } from 'lucide-react';
import { BADGES, getLevel, XP, XP_LABELS } from '../../../shared/gamification/rules';
import type { CompletionSummary } from '../../../shared/types';
import { formatDuration, formatNumber } from '../utils/format';
import { BadgeMedal } from './BadgeMedal';
import { Button, Modal, ProgressBar } from './ui';

export const WorkoutSummary = ({ summary, onClose }: { summary: CompletionSummary; onClose: () => void }) => {
  const level = getLevel(summary.xpAfter);
  const isLevelUp = level.level > getLevel(summary.xpBefore).level;
  const xpTypes = [...new Set(summary.xpEvents.map((event) => event.type))];
  const newBadges = BADGES.filter(({ id }) => summary.newBadgeIds.includes(id));

  return (
    <Modal title="Starkes Training!" onClose={onClose} className="max-w-2xl">
      <dl className="grid grid-cols-3 gap-3 text-center">
        <Figure label="Übungen" value={String(summary.exerciseCount)} />
        <Figure label="Sätze" value={String(summary.setCount)} />
        <Figure label="Dauer" value={formatDuration(summary.activeSeconds)} />
      </dl>

      <div className="grid grid-cols-2 items-start gap-6">
        <section>
          <h3 className="mb-2 text-lg font-bold text-accent">+{summary.xpAfter - summary.xpBefore} XP</h3>
          <ul className="mb-3 flex flex-col gap-1 text-muted">
            {xpTypes.map((type) => {
              const count = summary.xpEvents.filter((event) => event.type === type).length;
              return (
                <li key={type} className="flex justify-between gap-3">
                  {XP_LABELS[type]}{count > 1 && ` (${count}×)`}
                  <span className="tabular-nums">+{count * XP[type]}</span>
                </li>
              );
            })}
          </ul>
          <p className="mb-1.5 font-semibold">{isLevelUp ? 'Neues Level: ' : 'Level '}{level.level} · {level.title}</p>
          <ProgressBar percent={level.percent} label="Fortschritt zum nächsten Level" />
        </section>
        <section className="flex flex-col gap-3">
          {summary.records.map((record) => (
            <p key={record.exerciseId} className="flex items-center gap-3">
              <Trophy className="size-9 shrink-0 p-1 text-warning" />
              <span>
                <span className="block font-semibold">Neuer Rekord: {record.name}</span>
                <span className="text-muted">{record.weightKg ? `${formatNumber(record.weightKg)} kg × ${record.reps}` : `${record.reps} Wdh.`}</span>
              </span>
            </p>
          ))}
          {newBadges.map((badge) => (
            <p key={badge.id} className="flex items-center gap-3">
              <BadgeMedal badge={badge} className="size-9" />
              <span>
                <span className="block font-semibold">Neues Badge: {badge.name}</span>
                <span className="text-muted">{badge.description}</span>
              </span>
            </p>
          ))}
        </section>
      </div>
      <Button variant="primary" className="min-h-14 shrink-0" onClick={onClose}>Fertig</Button>
    </Modal>
  );
};

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col-reverse rounded-xl bg-raised p-3">
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="text-2xl font-bold">{value}</dd>
  </div>
);
