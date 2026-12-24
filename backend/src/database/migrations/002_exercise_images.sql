-- Dateiname in frontend/public/images/exercises, leer = Platzhalter
ALTER TABLE exercises ADD COLUMN image TEXT NOT NULL DEFAULT '';

INSERT OR IGNORE INTO exercises (id, name, muscle_group, equipment, type) VALUES
  ('bankdruecken', 'Bankdrücken', 'Brust', 'Trainingsbank', 'strength');

UPDATE exercises SET image = CASE id
  WHEN 'bankdruecken' THEN 'bench-press.png'
  WHEN 'brustpresse' THEN 'chest-press.png'
  WHEN 'butterfly' THEN 'chest-fly.png'
  WHEN 'latzug' THEN 'lat-pulldown.png'
  WHEN 'rudermaschine' THEN 'seated-row.png'
  WHEN 'schulterpresse' THEN 'shoulder-press.png'
  WHEN 'bizepsmaschine' THEN 'biceps-curl.png'
  WHEN 'trizepsdruecken' THEN 'triceps-pushdown.png'
  WHEN 'beinpresse' THEN 'leg-press.png'
  WHEN 'beinstrecker' THEN 'leg-extension.png'
  WHEN 'beinbeuger' THEN 'leg-curl.png'
  WHEN 'wadenheben' THEN 'calf-raise.png'
  WHEN 'bauchmaschine' THEN 'ab-crunch.png'
  WHEN 'laufband' THEN 'treadmill.png'
  WHEN 'rudern' THEN 'rowing.png'
  ELSE ''
END;
