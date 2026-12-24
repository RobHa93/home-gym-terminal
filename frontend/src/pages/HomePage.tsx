import { useEffect, useState } from 'react';
import { ChevronRight, Info, TriangleAlert, UserPlus } from 'lucide-react';
import { BADGES, getLevel } from '../../../shared/gamification/rules';
import type { HomeData, HomeUser } from '../../../shared/types';
import { api } from '../api/client';
import { AboutDialog } from '../components/AboutDialog';
import { BadgeMedal } from '../components/BadgeMedal';
import { Avatar, Button, EmptyNote, ErrorNote, ProgressBar } from '../components/ui';
import { UserForm } from '../components/UserForm';
import { useLoad } from '../hooks/useLoad';
import { formatShortDate } from '../utils/format';

const REFRESH_MS = 60_000;
const MAX_CLOCK_DIFFERENCE_MS = 5 * 60_000;
const badgeById = new Map(BADGES.map((badge) => [badge.id, badge]));

const loadHome = async (): Promise<HomeData & { isClockWrong: boolean }> => {
  const home = await api.getHome();
  return { ...home, isClockWrong: Math.abs(Date.parse(home.serverTime) - Date.now()) > MAX_CLOCK_DIFFERENCE_MS };
};

export const HomePage = ({ onSelect }: { onSelect: (userId: string) => void }) => {
  const { data, error, reload } = useLoad(loadHome);
  const [isCreating, setIsCreating] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(reload, REFRESH_MS);
    return () => clearInterval(interval);
  }, [reload]);

  const users = data?.users ?? [];
  return (
    <main className="h-full overflow-y-auto p-6">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/UI/logo.svg" alt="" className="size-10" />
          <h1 className="text-3xl font-bold">Wer trainiert?</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setIsAboutOpen(true)}>
            <Info /> Info & Quellcode
          </Button>
          <Button onClick={() => setIsCreating(true)}>
            <UserPlus /> Neues Profil
          </Button>
        </div>
      </header>

      <div className="mb-4 flex flex-col gap-3 empty:hidden">
        <ErrorNote>{error}</ErrorNote>
        {data?.isClockWrong && (
          <p role="alert" className="flex items-center gap-3 rounded-xl bg-warning/15 px-4 py-3 text-warning">
            <TriangleAlert className="shrink-0" />
            Die Uhr des Servers geht falsch ({new Date(data.serverTime).toLocaleString('de-CH')}). Neue Trainings bekämen ein
            falsches Datum. Verbinde den Raspberry Pi kurz mit dem Internet oder stelle die Zeit von Hand.
          </p>
        )}
      </div>

      {data && users.length === 0 && <EmptyNote>Noch keine Profile. Lege oben rechts dein erstes Profil an.</EmptyNote>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(20rem,1fr))] gap-4">
        {users.map((user) => (
          <UserCard key={user.id} user={user} onSelect={() => onSelect(user.id)} />
        ))}
      </div>

      {users.length > 0 && (
        <div className="mt-8 grid grid-cols-[1fr_2fr] items-start gap-8">
          <LatestAchievements users={users} />
          <BadgeComparison users={users} />
        </div>
      )}

      {isAboutOpen && <AboutDialog onClose={() => setIsAboutOpen(false)} />}
      {isCreating && <UserForm usedColors={users.map((user) => user.color)} onSaved={(user) => onSelect(user.id)} onClose={() => setIsCreating(false)} />}
    </main>
  );
};

const UserCard = ({ user, onSelect }: { user: HomeUser; onSelect: () => void }) => {
  const level = getLevel(user.xp);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`${user.name} auswählen`}
      className="flex flex-col gap-4 rounded-2xl bg-panel p-5 text-left active:bg-raised"
    >
      <span className="flex w-full items-center gap-4">
        <Avatar user={user} className="size-16 text-2xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xl font-bold">{user.name}</span>
          <span className="block text-muted">Level {level.level} · {level.title}</span>
        </span>
        <ChevronRight className="text-muted" />
      </span>
      <span className="block w-full">
        <ProgressBar percent={level.percent} label={`Fortschritt zum nächsten Level von ${user.name}`} />
      </span>
      <span className="text-muted">
        <strong className="text-ink">{user.workoutCount}</strong> {user.workoutCount === 1 ? 'Workout' : 'Workouts'} ·{' '}
        <strong className="text-ink">{user.badges.length}</strong> {user.badges.length === 1 ? 'Badge' : 'Badges'}
      </span>
      {user.badges.length > 0 && (
        <span className="flex gap-2">
          {user.badges.slice(-5).map(({ badgeId }) => {
            const badge = badgeById.get(badgeId);
            return badge && <BadgeMedal key={badgeId} badge={badge} />;
          })}
        </span>
      )}
      {user.openWorkout && (
        <span className="w-full rounded-xl bg-warning/15 px-3 py-2 font-semibold text-warning">
          Offenes Training: {user.openWorkout.title}
        </span>
      )}
    </button>
  );
};

const LatestAchievements = ({ users }: { users: HomeUser[] }) => {
  const latest = users
    .flatMap((user) => user.badges.map((unlocked) => ({ user, ...unlocked })))
    .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
    .slice(0, 6);
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">Neueste Erfolge</h2>
      {latest.length === 0 && <EmptyNote>Der erste Erfolg wartet nach dem ersten Workout.</EmptyNote>}
      <ul className="flex flex-col gap-3">
        {latest.map(({ user, badgeId, unlockedAt }) => {
          const badge = badgeById.get(badgeId);
          return (
            badge && (
              <li key={user.id + badgeId} className="flex items-center gap-3">
                <BadgeMedal badge={badge} />
                <span className="min-w-0">
                  <span className="block font-semibold">{badge.name}</span>
                  <span className="text-sm text-muted">{user.name}, {formatShortDate(unlockedAt)}</span>
                </span>
              </li>
            )
          );
        })}
      </ul>
    </section>
  );
};

const BadgeComparison = ({ users }: { users: HomeUser[] }) => (
  <section>
    <h2 className="mb-3 text-xl font-bold">Wer hat welches Badge?</h2>
    <ul className="grid grid-cols-2 gap-x-6">
      {BADGES.map((badge) => {
        const owners = users.filter((user) => user.badges.some(({ badgeId }) => badgeId === badge.id));
        return (
          <li key={badge.id} className="flex min-h-14 items-center gap-3 border-b border-line py-2">
            <BadgeMedal badge={badge} isUnlocked={owners.length > 0} className="size-9" />
            <span className={`flex-1 ${owners.length > 0 ? '' : 'text-muted'}`}>{badge.name}</span>
            <span className="flex flex-wrap justify-end gap-1" role="img" aria-label={owners.map(({ name }) => name).join(', ') || 'noch niemand'}>
              {owners.map((user) => <Avatar key={user.id} user={user} className="size-8 text-xs" />)}
            </span>
          </li>
        );
      })}
    </ul>
  </section>
);
