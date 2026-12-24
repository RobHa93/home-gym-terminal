CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) > 0),
  color TEXT NOT NULL,
  weekly_goal INTEGER CHECK (weekly_goal BETWEEN 1 AND 7),
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE exercises (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name) > 0),
  muscle_group TEXT NOT NULL,
  equipment TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('strength', 'bodyweight', 'cardio')),
  notes TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
) STRICT;

CREATE TABLE workouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'completed')),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  -- Abgerechnete Trainingszeit. Läuft das Workout, kommt die Zeit seit running_since dazu.
  active_seconds INTEGER NOT NULL DEFAULT 0 CHECK (active_seconds >= 0),
  running_since TEXT,
  -- Letztes Lebenszeichen des Servers, damit ein Stromausfall nicht als Training zählt.
  heartbeat_at TEXT,
  weekly_goal INTEGER,
  -- Kennung der letzten Speicherung, damit ein veralteter Stand nichts überschreibt.
  revision TEXT NOT NULL,
  CHECK ((status = 'active') = (running_since IS NOT NULL)),
  CHECK ((status = 'completed') = (ended_at IS NOT NULL))
) STRICT;

CREATE INDEX workouts_by_user ON workouts(user_id, started_at);
CREATE UNIQUE INDEX one_open_workout_per_user ON workouts(user_id) WHERE status <> 'completed';

CREATE TABLE workout_exercises (
  id TEXT PRIMARY KEY,
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL REFERENCES exercises(id) ON DELETE RESTRICT,
  position INTEGER NOT NULL,
  UNIQUE (workout_id, exercise_id)
) STRICT;

CREATE INDEX workout_exercises_by_exercise ON workout_exercises(exercise_id);

CREATE TABLE workout_sets (
  id TEXT PRIMARY KEY,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  set_type TEXT NOT NULL CHECK (set_type IN ('normal', 'warmup')),
  weight_kg REAL CHECK (weight_kg >= 0),
  reps INTEGER CHECK (reps >= 0),
  duration_seconds INTEGER CHECK (duration_seconds >= 0),
  distance_km REAL CHECK (distance_km >= 0),
  completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
  notes TEXT NOT NULL DEFAULT ''
) STRICT;

CREATE INDEX workout_sets_by_exercise ON workout_sets(workout_exercise_id);

-- Abgeleitete Daten: werden nach jeder Änderung vollständig aus den Workouts neu berechnet.
CREATE TABLE xp_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  occurred_at TEXT NOT NULL,
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_id TEXT REFERENCES exercises(id)
) STRICT;

CREATE INDEX xp_events_by_user ON xp_events(user_id);

CREATE TABLE user_badges (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY (user_id, badge_id)
) STRICT;

INSERT INTO exercises (id, name, muscle_group, equipment, type) VALUES
  ('brustpresse', 'Brustpresse', 'Brust', 'Maschine', 'strength'),
  ('butterfly', 'Butterfly', 'Brust', 'Maschine', 'strength'),
  ('latzug', 'Latzug', 'Rücken', 'Kabelzug', 'strength'),
  ('rudermaschine', 'Rudermaschine', 'Rücken', 'Maschine', 'strength'),
  ('schulterpresse', 'Schulterpresse', 'Schultern', 'Maschine', 'strength'),
  ('bizepsmaschine', 'Bizepsmaschine', 'Bizeps', 'Maschine', 'strength'),
  ('trizepsdruecken', 'Trizepsdrücken am Kabel', 'Trizeps', 'Kabelzug', 'strength'),
  ('beinpresse', 'Beinpresse', 'Beine', 'Maschine', 'strength'),
  ('beinstrecker', 'Beinstrecker', 'Beine', 'Maschine', 'strength'),
  ('beinbeuger', 'Beinbeuger', 'Beine', 'Maschine', 'strength'),
  ('wadenheben', 'Wadenheben', 'Waden', 'Maschine', 'strength'),
  ('bauchmaschine', 'Bauchmaschine', 'Bauch', 'Maschine', 'strength'),
  ('laufband', 'Laufband', 'Cardio', 'Laufband', 'cardio'),
  ('rudern', 'Rudern', 'Cardio', 'Rudergerät', 'cardio');
