// Alle Regeln für XP, Level und Badges an einer Stelle.
import type { ProgressStats, XpEventType } from '../types.ts';

export const XP: Record<XpEventType, number> = {
  workout: 100,
  variety: 25,
  record: 50,
  weekly_goal: 150,
  goal_streak: 300,
};

export const XP_LABELS: Record<XpEventType, string> = {
  workout: 'Workout abgeschlossen',
  variety: 'Mindestens 3 Übungen',
  record: 'Persönlicher Rekord',
  weekly_goal: 'Wochenziel erreicht',
  goal_streak: '4 Zielwochen in Folge',
};

export const VARIETY_MIN_EXERCISES = 3;
export const GOAL_STREAK_WEEKS = 4;

// Bei drei Trainings pro Woche dauert der Weg zu Level 12 ungefähr ein Jahr.
export const LEVELS = [
  { title: 'Anfänger', xp: 0 },
  { title: 'Regelmässig aktiv', xp: 200 },
  { title: 'Motiviert', xp: 600 },
  { title: 'Hingebungsvoll', xp: 1300 },
  { title: 'Fortgeschritten', xp: 2500 },
  { title: 'Stark', xp: 4500 },
  { title: 'Athletisch', xp: 7500 },
  { title: 'Diszipliniert', xp: 11500 },
  { title: 'Unaufhaltsam', xp: 16500 },
  { title: 'Elite', xp: 22500 },
  { title: 'Champion', xp: 30000 },
  { title: 'Legende', xp: 39000 },
];

export interface LevelProgress {
  level: number;
  title: string;
  xpIntoLevel: number;
  /** null auf dem höchsten Level */
  xpForNextLevel: number | null;
  percent: number;
}

export const getLevel = (xp: number): LevelProgress => {
  const index = LEVELS.findLastIndex((level) => xp >= level.xp);
  const current = LEVELS[index];
  const next = LEVELS[index + 1];
  const xpIntoLevel = xp - current.xp;
  const xpForNextLevel = next ? next.xp - current.xp : null;
  return {
    level: index + 1,
    title: current.title,
    xpIntoLevel,
    xpForNextLevel,
    percent: xpForNextLevel ? Math.floor((xpIntoLevel / xpForNextLevel) * 100) : 100,
  };
};

export type BadgeIcon = 'flag' | 'dumbbell' | 'calendar' | 'clock' | 'trophy' | 'target' | 'flame';

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: BadgeIcon;
  stat: keyof ProgressStats;
  target: number;
}

const HOUR = 3600;

export const BADGES: Badge[] = [
  { id: 'first_workout', name: 'Erstes Workout', description: 'Schliesse dein erstes Workout ab', icon: 'flag', stat: 'workouts', target: 1 },
  { id: 'workouts_5', name: '5 Workouts', description: 'Schliesse 5 Workouts ab', icon: 'dumbbell', stat: 'workouts', target: 5 },
  { id: 'workouts_10', name: '10 Workouts', description: 'Schliesse 10 Workouts ab', icon: 'dumbbell', stat: 'workouts', target: 10 },
  { id: 'workouts_25', name: '25 Workouts', description: 'Schliesse 25 Workouts ab', icon: 'dumbbell', stat: 'workouts', target: 25 },
  { id: 'workouts_50', name: '50 Workouts', description: 'Schliesse 50 Workouts ab', icon: 'dumbbell', stat: 'workouts', target: 50 },
  { id: 'workouts_100', name: '100 Workouts', description: 'Schliesse 100 Workouts ab', icon: 'dumbbell', stat: 'workouts', target: 100 },
  { id: 'active_days_7', name: '7 aktive Tage', description: 'Trainiere an 7 verschiedenen Tagen', icon: 'calendar', stat: 'activeDays', target: 7 },
  { id: 'active_days_30', name: '30 aktive Tage', description: 'Trainiere an 30 verschiedenen Tagen', icon: 'calendar', stat: 'activeDays', target: 30 },
  { id: 'hours_10', name: '10 Stunden', description: 'Trainiere insgesamt 10 Stunden', icon: 'clock', stat: 'activeSeconds', target: 10 * HOUR },
  { id: 'hours_50', name: '50 Stunden', description: 'Trainiere insgesamt 50 Stunden', icon: 'clock', stat: 'activeSeconds', target: 50 * HOUR },
  { id: 'first_record', name: 'Erster Rekord', description: 'Stelle einen persönlichen Rekord auf', icon: 'trophy', stat: 'records', target: 1 },
  { id: 'records_10', name: '10 Rekorde', description: 'Stelle 10 persönliche Rekorde auf', icon: 'trophy', stat: 'records', target: 10 },
  { id: 'weekly_goal', name: 'Wochenziel', description: 'Erreiche dein Wochenziel', icon: 'target', stat: 'goalWeeks', target: 1 },
  { id: 'weeks_goal_4', name: '4 Zielwochen', description: 'Erreiche dein Wochenziel 4 Wochen in Folge', icon: 'flame', stat: 'bestGoalStreak', target: GOAL_STREAK_WEEKS },
];
