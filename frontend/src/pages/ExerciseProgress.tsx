import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import { EmptyNote, ErrorNote, Field, Select } from '../components/ui';
import { useLoad } from '../hooks/useLoad';
import { formatDate, formatNumber, formatSet, formatShortDate } from '../utils/format';
import { getMetrics, getSeries } from '../utils/progressSeries';

const AXIS = { stroke: 'var(--color-line)', tick: { fill: 'var(--color-muted)', fontSize: 14 }, tickLine: false };

const ExerciseProgress = ({ userId, exerciseIds }: { userId: string; exerciseIds: string[] }) => {
  const [exerciseId, setExerciseId] = useState(exerciseIds[0]);
  const [metricId, setMetricId] = useState('');
  const { data, error } = useLoad(async () => {
    const [exercises, sessions] = await Promise.all([api.getExercises(), api.getExerciseSessions(userId, exerciseId)]);
    return { exercises, sessions, exercise: exercises.find(({ id }) => id === exerciseId)! };
  }, exerciseId);

  if (!data) return <ErrorNote>{error}</ErrorNote>;

  const { exercise, sessions } = data;
  const metrics = getMetrics(sessions, exercise.type);
  const metric = metrics.find(({ id }) => id === metricId) ?? metrics[0];
  const series = metric ? getSeries(sessions, metric) : [];
  const format = (value: number) => `${formatNumber(value)} ${metric.unit}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3">
        <Field label="Übung">
          <Select value={exerciseId} onChange={(event) => setExerciseId(event.target.value)}>
            {data.exercises.filter(({ id }) => exerciseIds.includes(id)).map(({ id, name }) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Wert">
          <Select value={metric?.id} onChange={(event) => setMetricId(event.target.value)}>
            {metrics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </Select>
        </Field>
      </div>

      {series.length > 0 && (
        <p className="text-lg text-muted">
          Bestwert <strong className="text-ink">{format(Math.max(...series.map(({ value }) => value)))}</strong>, zuletzt{' '}
          <strong className="text-ink">{format(series.at(-1)!.value)}</strong>
        </p>
      )}
      {series.length > 1 ? (
        <div className="h-64 rounded-2xl bg-panel p-4" role="img" aria-label={`Verlauf ${exercise.name}: ${metric.label}`}>
          <ResponsiveContainer>
            <LineChart data={series} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis dataKey="date" tickFormatter={formatShortDate} minTickGap={40} {...AXIS} />
              <YAxis width={56} allowDecimals={false} domain={[(min: number) => Math.max(0, Math.floor(min) - 1), (max: number) => Math.ceil(max) + 1]} tickFormatter={formatNumber} {...AXIS} axisLine={false} />
              <Tooltip
                formatter={(value) => [format(Number(value)), metric.label]}
                labelFormatter={(date) => formatDate(String(date))}
                contentStyle={{ background: 'var(--color-raised)', border: '1px solid var(--color-line)', borderRadius: 12 }}
                itemStyle={{ color: 'var(--color-ink)' }}
                labelStyle={{ color: 'var(--color-muted)' }}
              />
              <Line dataKey="value" stroke="var(--color-accent)" strokeWidth={2} dot={{ r: 4, fill: 'var(--color-accent)' }} activeDot={{ r: 7 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyNote>Ab zwei Trainings mit diesem Wert erscheint hier ein Verlauf.</EmptyNote>
      )}

      <ul className="flex flex-col">
        {sessions.map((session) => (
          <li key={session.workoutId} className="flex gap-4 border-b border-line py-3">
            <span className="w-24 shrink-0 text-muted">{formatShortDate(session.startedAt)}</span>
            <span>{session.sets.map((set) => formatSet(set, exercise.type)).join('  |  ')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default ExerciseProgress;
