import { BADGES, getLevel, type Badge } from '../../../shared/gamification/rules';
import type { Achievements, ProgressStats, User } from '../../../shared/types';
import { api } from '../api/client';
import { BadgeMedal } from '../components/BadgeMedal';
import { EmptyNote, ErrorNote, PageTitle, ProgressBar } from '../components/ui';
import { useLoad } from '../hooks/useLoad';
import { formatDuration, formatNumber, formatShortDate } from '../utils/format';

export const AchievementsPage = ({ user }: { user: User }) => {
  // Neu laden, wenn das Wochenziel im Profil geändert wurde.
  const { data, error } = useLoad(() => api.getAchievements(user.id), String(user.weeklyGoal));
  return (
    <>
      <PageTitle title="Erfolge" />
      <ErrorNote>{error}</ErrorNote>
      {data && <Overview data={data} />}
    </>
  );
};

const Overview = ({ data }: { data: Achievements }) => {
  const level = getLevel(data.xp);
  const { stats, week } = data;
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 gap-4">
        <section className="flex flex-col justify-between gap-3 rounded-2xl bg-panel p-5">
          <h2 className="text-2xl font-bold">Level {level.level} · {level.title}</h2>
          <div>
            <ProgressBar percent={level.percent} label="Fortschritt zum nächsten Level" />
            <p className="mt-2 text-muted">
              {level.xpForNextLevel === null
                ? `${data.xp} XP, höchstes Level erreicht`
                : `${data.xp} XP, noch ${level.xpForNextLevel - level.xpIntoLevel} bis Level ${level.level + 1}`}
            </p>
          </div>
        </section>
        <section className="flex flex-col justify-between gap-3 rounded-2xl bg-panel p-5">
          <h2 className="text-2xl font-bold">Diese Woche</h2>
          {week.goal === null ? (
            <p className="text-muted">
              {week.activeDays} {week.activeDays === 1 ? 'Trainingstag' : 'Trainingstage'}. Ein Wochenziel legst du im Profil
              fest, oben links auf deinem Namen.
            </p>
          ) : (
            <div>
              <ProgressBar percent={(week.activeDays / week.goal) * 100} label="Wochenziel" />
              <p className="mt-2 text-muted">
                {week.activeDays} von {week.goal} {week.goal === 1 ? 'Trainingstag' : 'Trainingstagen'}
                {week.activeDays >= week.goal && ', Ziel erreicht'}
              </p>
            </div>
          )}
        </section>
      </div>

      <p className="text-lg text-muted">
        Bisher <strong className="text-ink">{stats.workouts}</strong> {stats.workouts === 1 ? 'Workout' : 'Workouts'} an{' '}
        <strong className="text-ink">{stats.activeDays}</strong> {stats.activeDays === 1 ? 'Tag' : 'Tagen'},{' '}
        <strong className="text-ink">{formatDuration(stats.activeSeconds)}</strong> Trainingszeit und{' '}
        <strong className="text-ink">{stats.records}</strong> {stats.records === 1 ? 'Rekord' : 'Rekorde'}.
      </p>

      <section>
        <h2 className="mb-3 text-xl font-bold">Badges</h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-3">
          {BADGES.map((badge) => (
            <BadgeItem key={badge.id} badge={badge} stats={stats} unlockedAt={data.badges.find(({ badgeId }) => badgeId === badge.id)?.unlockedAt} />
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Persönliche Bestleistungen</h2>
        {data.bests.length === 0 && <EmptyNote>Noch keine Bestleistungen erfasst.</EmptyNote>}
        <ul className="grid grid-cols-2 gap-x-8">
          {data.bests.map((best) => (
            <li key={best.exerciseId} className="flex items-baseline justify-between gap-3 border-b border-line py-3">
              <span>{best.name}</span>
              <span className="text-right whitespace-nowrap">
                <strong>{best.weightKg ? `${formatNumber(best.weightKg)} kg × ${best.reps}` : `${best.reps} Wdh.`}</strong>
                <span className="ml-3 text-sm text-muted">{formatShortDate(best.achievedAt)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

interface BadgeItemProps {
  badge: Badge;
  stats: ProgressStats;
  unlockedAt: string | undefined;
}

const BadgeItem = ({ badge, stats, unlockedAt }: BadgeItemProps) => {
  const current = Math.min(stats[badge.stat], badge.target);
  const toText = (value: number) => (badge.stat === 'activeSeconds' ? `${Math.floor(value / 3600)} h` : String(value));
  return (
    <li className="flex items-center gap-3 rounded-xl bg-panel p-3">
      <BadgeMedal badge={badge} isUnlocked={unlockedAt !== undefined} className="size-12" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{badge.name}</p>
        <p className="text-sm text-muted">{badge.description}</p>
        <p className={`text-sm ${unlockedAt ? 'text-accent' : 'text-muted'}`}>
          {unlockedAt ? `Erreicht am ${formatShortDate(unlockedAt)}` : `${toText(current)} von ${toText(badge.target)}`}
        </p>
      </div>
    </li>
  );
};
