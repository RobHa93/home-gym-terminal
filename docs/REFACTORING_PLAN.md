# Refactoring-Plan: LiftShift → Home Gym Terminal

Stand: 24.12.2026 · Basis: Branch `personal-core`, Commit `1d78530` · Status: **umgesetzt**, aktueller Stand im [Workbook](../WORKBOOK.md). Abschnitte 2 bis 4 beschreiben den alten Code.

## 1. Kurzfassung

- Der letzte Commit hat Hevy-Backend, Marketing-Seiten und Telemetrie bereits entfernt und einen manuellen Tracker mit XP und Badges ergänzt. Ein `backend/` existiert nicht mehr und wird neu gebaut.
- Der manuelle Tracker ist gut isoliert: 15 Dateien, rund 1'700 Zeilen. Zusammen mit der Trainings- und Übungs-UI sind rund 3'500 von 54'900 Zeilen das Ausgangsmaterial. Der grosse Rest ist die alte CSV-Analytik und kann weg.
- Die Gamification lässt sich übernehmen, aber nicht unverändert. Sieben Fehler darin sind nachgewiesen (Abschnitt 3). Vor allem kennt sie keine Neuberechnung, die Bearbeiten, Wiederöffnen und Löschen voraussetzen.
- Empfohlene Reihenfolge: zuerst abbauen, dann Logik korrigieren, dann Backend, dann die fünf Bereiche einzeln umstellen.

## 2. Ist-Zustand

| Prüfung | Ergebnis |
|---|---|
| Tests (`vitest run`) | 57 von 57 grün, 8 Dateien |
| Production-Build | erfolgreich; 32,6 MB in `dist/client`, davon 1,8 MB JavaScript |
| Typecheck (`tsc --noEmit`) | **5 Fehler** (4 × Bodymap, 1 × `UserPreferencesModal`); der Build prüft Typen nicht und zeigt sie deshalb nicht |
| `npm audit` | 14 Meldungen: 1 kritisch (`vite`), 8 hoch; für `xlsx` gibt es keinen Fix |
| Umfang | 742 Dateien, davon 472 Quelldateien im Frontend |

### Architektur

- Reine Browser-App: React 19, Vite 8, Vike (Prerendering), HashRouter. Kein Server, keine Benutzer.
- `App.tsx` (725 Zeilen) führt Datenquellen zusammen, steuert Filter, Hintergrundbilder und Toasts.
- Manuelle Workouts werden über `manualWorkoutAdapter.ts` ins alte CSV-Format `WorkoutSet[]` umgewandelt, damit Dashboard und Historie sie anzeigen. Genau diese Kopplung fällt weg.
- `AchievementsView` zieht dadurch 259 Dateien (31'700 Zeilen) nach, obwohl der eigentliche Inhalt in `RewardsTab` (73 Zeilen) steckt.

### Datenmodell und Speicherung

- Alles liegt in einem einzigen komprimierten LocalStorage-Eintrag: `liftshift_gym_tracker_data_v1`.
- Workouts enthalten Übungen und Sätze verschachtelt. Übungen haben stabile IDs, die Rekordlogik vergleicht aber Namen.
- XP-Events und Badges werden nur angehängt, nie korrigiert.

### Workout-Tracking

Vorhanden: Start, Pause, Fortsetzen, Beenden, Verwerfen, Sätze, Satztypen, Cardio, Notizfeld im Typ.
Es fehlen: Werte des letzten Trainings, Workout-Name in der UI, Notizen in der UI, Warnung bei offenen Sätzen, Bearbeiten, Wiederöffnen und Löschen abgeschlossener Workouts.

### Toter Code und unnötige Abhängigkeiten

- 73 Dateien (rund 2'900 Zeilen) sind von keiner Seite aus erreichbar, darunter alte Bodymaps und der KI-Dialog. Einzelne davon sind Konfigurations- oder Typdateien, die ein Import-Graph nicht erfasst.
- `styled-components` und `xlsx` werden nirgends importiert.
- `svgpath` steht als Dev-Abhängigkeit, wird aber zur Laufzeit gebraucht (nur Bodymap, entfällt).

### Overengineering

Mehrstufiger Berechnungs-Cache, Prefetching, Dashboard-Warmup, globale Kalenderfilter, vier Themes, drei Schriften, Hintergrundbilder, Chunk-Reload-Logik und Fingerprint-Abgleich von Übungsnamen. Für wenige Personen mit einigen hundert Workouts ist nichts davon nötig.

## 3. Gefundene Fehler

Die Punkte 1 bis 9 wurden mit einem Skript gegen den bestehenden Code nachgestellt, die übrigen stammen aus dem Lesen des Codes.

| # | Fehler | Folge | Ort |
|---|---|---|---|
| 1 | Leeres Workout ergibt 100 XP und das Badge «Erstes Workout» | verletzt «keine XP für leere Workouts» | `completionFlow.ts` |
| 2 | «4 Wochen in Folge» zählt alle Zielwochen, nicht aufeinanderfolgende | Badge wird falsch vergeben | `completionFlow.ts`, `useWorkoutTracker.ts` |
| 3 | Aufwärmsätze zählen als Rekord | falsche Rekorde | `xpEngine.ts` |
| 4 | Erster Körpergewichtssatz nach Sätzen mit Gewicht gilt als Rekord | falsche Rekorde | `xpEngine.ts` |
| 5 | Rekorde hängen am Übungsnamen | Umbenennen löscht die Rekordhistorie | `xpEngine.ts` |
| 6 | Wochenserie reisst an der Sommerzeit-Umstellung (3 Wochen → 1) | Serien und XP falsch | `xpEngine.ts` |
| 7 | Tagesserie zählt an der Sommerzeit-Umstellung falsch (4 → 3) | Anzeige falsch | `streakEngine.ts` |
| 8 | Ausgeschaltetes Gerät zählt als Trainingszeit (30 Min + 10 h aus = 10,5 h) | falsche Dauer nach Stromausfall | `workoutSession.ts` |
| 9 | Mehr Wiederholungen bei gleichem Gewicht sind kein Rekord | kein Fehler, aber zu entscheiden | `xpEngine.ts` |
| 10 | Unlesbare Daten werden durch leere ersetzt und sofort überschrieben | **stiller Datenverlust** | `workoutTrackerStorage.ts`, `useWorkoutTracker.ts` |
| 11 | Speicherfehler landen nur in der Konsole | stiller Datenverlust | `createStorageManager.ts` |
| 12 | «Beenden» schliesst sofort ab, ohne Hinweis auf offene Sätze | versehentlicher Abschluss | `ActiveWorkoutPanel.tsx` |
| 13 | Gewichts- und Wiederholungsfelder lassen sich nicht leeren | mühsame Eingabe | `SetRow.tsx` |
| 14 | Übung anlegen liest ein Ergebnis aus einem React-State-Updater | kann je nach Zeitpunkt abstürzen | `useWorkoutTracker.ts` |

Zusätzlich:

- **Levelkurve:** Wer dreimal pro Woche trainiert, sammelt rund 600 XP pro Woche und erreicht das Höchstlevel 12 (6'600 XP) nach etwa 11 Wochen. Für langfristige Motivation ist das zu schnell.
- **Badge «7-Tage-Streak»** belohnt Training ohne Ruhetag und widerspricht damit der Anforderung.
- **Offline-Betrieb:** Fünf Schriftfamilien werden von Google geladen, Übungsbilder und Videos von einem fremden Server.

## 4. KEEP / REMOVE / REFACTOR / ADD

### KEEP

| Was | Woher |
|---|---|
| Reine Workout-Funktionen (Übung und Satz hinzufügen, ändern, entfernen) | `utils/workout/workoutSession.ts` |
| Übungsbibliothek: Anlegen, Duplikatprüfung, Filter, 14 deutsche Startübungen | `utils/workout/exerciseLibrary.ts` |
| XP-Regeln, Level, Badge-Katalog (zentral im Code) | `utils/gamification/` |
| UI-Bausteine: Satzzeilen, Übungsauswahl, Zusammenfassung, Erfolge, Workout-Details | `components/training/ui/` |
| Bestehende Tests der Kernlogik | 8 Testdateien, soweit die Funktion bleibt |
| React, TypeScript, Vite, Tailwind, Lucide, Recharts | `package.json` |
| `LICENSE` (AGPL-3.0), Urheberangaben und Verweis auf das Originalprojekt | – |

### REMOVE

| Was | Ort |
|---|---|
| CSV-Parser, Motra/Strong/Hevy/Lyfta-Reste, Quellenzusammenführung | `utils/csv`, `App.tsx`, `dataSourceStorage.ts`, `manualWorkoutAdapter.ts` |
| Analytik: Hypertrophie, Verletzungsrisiko, Kraftbalance, Plateau, Satzkommentare | `utils/analysis`, `utils/training`, `components/insights`, `components/dashboard` |
| Bodymaps und Heatmaps | `components/bodyMap`, `components/muscleAnalysis`, `utils/muscle` |
| Flex Cards, KI-Analyse, Exporte | `components/flexView`, `components/modals/aiAnalyze`, `utils/export` |
| Alte Übungs- und Historienansicht | `components/exerciseView`, `components/historyView` |
| Kalenderfilter, Caches, Prefetching, Warmup | `app/state`, `app/navigation`, `hooks/app`, `utils/prefetch`, `computationCache.ts` |
| Themes, Schriften, Hintergrundbilder, Transparenz | `components/theme`, `src/assets`, `UserPreferencesModal` |
| Vike, Prerendering, SEO | `pages`, `renderer`, `sitemap.xml`, `robots.txt`, `llms.txt`, `CNAME`, Plugins in `vite.config.ts` |
| Assets (rund 31 MB): Vergleichsbilder, Mockups, Karussell, Demo-CSV | `frontend/public` |
| Übungskatalog mit 6'847 Einträgen (englisch, verweist auf externe Medien) | `exercises_muscles_and_thumbnail_data.csv` |
| Geräte-Inventar (nirgends mit Übungen verknüpft) | `equipmentLibrary.ts`, Segment in `ExerciseLibraryView` |
| Docker, nginx, GitHub-Pages- und GHCR-Workflows | Root, `.github` |
| Veraltete Dokumente und Skripte | `plans`, `docs/STRENGTH-BALANCE-FEATURE.md`, `QUICKSTART.md`, `DOCKER.md`, `scripts` |

Abhängigkeiten, die entfallen: `date-fns`, `lz-string`, `motion`, `papaparse`, `react-router`, `styled-components`, `svgpath`, `terser`, `vike`, `vike-react`, `xlsx`.
Zur Laufzeit bleiben fünf: `react`, `react-dom`, `lucide-react`, `recharts`, `express`.

### REFACTOR

| Was | Änderung |
|---|---|
| Gamification | Statt Anhängen: vollständige Neuberechnung aus den Workouts (Abschnitt 6) |
| Rekorde | Vergleich über Übungs-ID, ohne Aufwärmsätze, Gewicht und Körpergewicht getrennt |
| Zeitmodell | Summe aktiver Sekunden statt Pausenliste (Abschnitt 6) |
| Datumslogik | Kalendertage statt 24-Stunden-Schritte |
| `useWorkoutTracker` (330 Zeilen) | Aufteilung: Workout, Übungen und Erfolge laden je eigene Daten |
| `ExerciseLibraryView` (627 Zeilen) | ohne Inventar und Sortierpfeile, ein gemeinsames Formular |
| `App.tsx` (725 Zeilen) | schlanke Hülle: Home oder Benutzersession mit Sidebar |
| Satztypen | nur noch «Normal» und «Aufwärmen» |
| Einheit | nur kg |

### ADD

Express-Backend mit SQLite · Benutzer und Sessions · Home Screen mit Community-Bereich · «Letztes Training» · Historie mit Bearbeiten, Wiederöffnen, Löschen · Fortschrittsdiagramm je Übung · Ziffernblock für Touch · Backup, Restore, systemd und Kiosk-Einrichtung

## 5. Zielarchitektur

```
Tablet-Browser ──WLAN, http://<pi>:3000──┐
                                         ├──> Express auf dem Pi (ein Prozess) ──> data/liftshift.db
Chromium am Pi ──http://localhost:3000───┘     ├─ /api/*   REST
(optional)                                     └─ /*       gebautes React-Frontend
```

`localhost` meint immer das eigene Gerät. Das Tablet ruft deshalb die Adresse des Pi auf. Die Daten liegen ausschliesslich auf dem Pi, das Tablet zeigt nur an.

```
liftshift/
├── frontend/          index.html, public/
│   └── src/
│       ├── components/    Button, Modal, Numpad, WorkoutEditor …
│       ├── pages/         home, workout, exercises, history, achievements
│       ├── api/           ein typisierter fetch-Client
│       ├── App.tsx, main.tsx, styles.css
├── backend/src/
│   ├── routes/        users, workouts, exercises
│   ├── services/      workouts, progress (Neuberechnung)
│   ├── database/      connection, migrations/*.sql
│   └── index.ts
├── shared/            types.ts, workout.ts, records.ts, gamification/
├── deploy/            systemd-Units, Kiosk-Start, backup.sh
├── data/              Datenbank und Backups (nicht in Git)
└── package.json       ein einziges Paket, keine Workspaces
```

### Technische Entscheidungen

| Thema | Empfehlung | Begründung |
|---|---|---|
| Node | Version 26 LTS | Support bis April 2029; Node 22 (bisherige `.nvmrc`) endet im April 2027 |
| SQLite | eingebautes `node:sqlite` | keine native Kompilierung auf dem Pi, Backup-Funktion enthalten. Status laut Node-Doku: «Release candidate». Rückfalloption: `better-sqlite3`, der Zugriff liegt nur in `database/` |
| TypeScript im Backend | direkt von Node ausgeführt | kein zusätzlicher Build-Schritt; `tsc --noEmit` prüft die Typen vor jedem Build |
| Navigation | einfacher React-State | fünf Ansichten im Kiosk brauchen keinen Router |
| Eingabeprüfung | kleine eigene Funktionen | drei Ressourcen rechtfertigen keine Bibliothek |

### API

| Bereich | Endpunkte |
|---|---|
| Home | `GET /api/home` (Benutzer, Level, Badges, offene Workouts, letzte Erfolge) |
| Benutzer | `POST /api/users`, `PATCH /api/users/:id`, `GET /api/users/:id/achievements` |
| Übungen | `GET /api/exercises`, `POST /api/exercises`, `PATCH /api/exercises/:id` |
| Workouts | `GET` und `POST /api/users/:id/workouts`; `GET`, `PUT` und `DELETE /api/users/:id/workouts/:wid` |
| Ablauf | `POST …/:wid/pause`, `/resume`, `/complete`, `/reopen` |
| Fortschritt | `GET /api/users/:id/exercises/:eid/history` (auch für «Letztes Training») |

`PUT` speichert immer das ganze Workout in einer Transaktion. Damit nutzen aktives Training und nachträgliche Bearbeitung denselben Editor und denselben Speicherweg. Die Benutzer-ID steht in jedem Pfad und wird in jeder Abfrage geprüft.

## 6. Datenbankmodell

```sql
users             (id, name UNIQUE, color, weekly_goal, created_at)
exercises         (id, name UNIQUE, muscle_group, equipment,
                   type CHECK (type IN ('strength','bodyweight','cardio')),
                   notes, is_active, created_at)
workouts          (id, user_id → users, title,
                   status CHECK (status IN ('active','paused','completed')),
                   started_at, ended_at,
                   active_seconds, running_since, heartbeat_at,
                   weekly_goal)
workout_exercises (id, workout_id → workouts ON DELETE CASCADE,
                   exercise_id → exercises ON DELETE RESTRICT, position)
workout_sets      (id, workout_exercise_id → workout_exercises ON DELETE CASCADE,
                   position, set_type, weight_kg, reps,
                   duration_seconds, distance_km, completed, notes)
xp_events         (id, user_id, type, amount, occurred_at, workout_id, exercise_id)
user_badges       (user_id, badge_id, unlocked_at, PRIMARY KEY (user_id, badge_id))

-- höchstens ein offenes Workout pro Benutzer, von der Datenbank erzwungen
CREATE UNIQUE INDEX one_open_workout ON workouts(user_id) WHERE status <> 'completed';
```

Migrationen sind nummerierte SQL-Dateien. Beim Start laufen die fehlenden in einer Transaktion; der Stand steht in `PRAGMA user_version`. Vor jeder Migration entsteht automatisch ein Backup.

### Regeln, die Konsistenz garantieren

1. **Neuberechnung statt Fortschreibung.** Nach Abschliessen, Bearbeiten, Wiederöffnen oder Löschen ersetzt eine Funktion alle XP-Events und Badges des Benutzers. Sie spielt dazu dessen abgeschlossene Workouts chronologisch durch, in derselben Transaktion wie die Änderung. Doppelte XP sind damit ausgeschlossen, und nicht mehr verdiente Badges verschwinden.
2. **Wochenziel wird je Workout festgehalten** (`weekly_goal`). Wer sein Ziel später ändert, verändert vergangene Wochen nicht.
3. **Zeitmodell.** Dauer = `active_seconds` + (jetzt − `running_since`). Pause und Abschluss buchen die laufende Zeit ein. Wiederöffnen startet nur `running_since` neu, die Zwischenzeit zählt also nicht. Die Dauer lässt sich direkt korrigieren.
4. **Stromausfall.** Der Server schreibt alle 30 Sekunden `heartbeat_at`. Beim Neustart wird ein laufendes Workout bis zum letzten Lebenszeichen gezählt und pausiert.
5. **Leere Workouts** (kein abgeschlossener Satz) lassen sich nicht abschliessen, nur fortsetzen oder verwerfen. Verwerfen löscht das Workout.
6. **Speicherfehler sind sichtbar.** Die Oberfläche zeigt sie an und versucht es erneut.

## 7. Migration bestehender Trainingsdaten

**Entfällt.** Entscheidung vom 24.12.2026: Im Browser liegen nur Demodaten. Es gibt weder Export noch Importskript, die neue Datenbank startet leer mit den 14 Startübungen. Die alte App bleibt über den Git-Tag `legacy-final` startbar.

## 8. Umsetzungsreihenfolge

Jede Etappe endet mit Typecheck, Tests, Build und eigenem Commit.

| Etappe | Inhalt | Braucht |
|---|---|---|
| 0 | Git und Node installieren, Arbeitsbranch, Tag `legacy-final` | Freigabe |
| 1 | **Abbau:** einfaches Vite statt Vike, Analytik, Importe, Assets und Abhängigkeiten entfernen. Tracker, Übungen und Erfolge laufen weiter | 0 |
| 2 | **Kernlogik** nach `shared/`: Zeitmodell, Rekorde, Neuberechnung; Fehler 1 bis 8 mit Tests beheben | 1 |
| 3 | **Backend:** SQLite, Migrationen, API, Transaktionen, Datentrennung, Tests | 2 |
| 4 | **Home und Sessions:** Profile, Benutzerauswahl, Sidebar, Hinweis auf offene Workouts | 3 |
| 5 | **Workout:** Editor, automatisches Speichern, letztes Training, Ziffernblock, Zusammenfassung. LocalStorage-Speicher entfällt | 4 |
| 6 | **Übungen:** gemeinsame Bibliothek, Typen, Deaktivieren | 3 |
| 7 | **Historie:** Details, Bearbeiten, Wiederöffnen, Löschen, Fortschrittsdiagramm | 5 |
| 8 | **Erfolge und Community:** Badge-Vergleich, letzte Erfolge, Wochenziel | 5 |
| 9 | **Raspberry Pi:** systemd, Kiosk, Backup und Restore, README | 7, 8 |
| 10 | **Abnahme:** Definition of Done durchgehen, drei Auflösungen, Neustart-Test auf dem Pi | 9 |

## 9. Raspberry Pi 4

| Thema | Vorgehen |
|---|---|
| **Uhrzeit** | Der Pi 4 hat keine batteriegepufferte Uhr. Ohne Internet ist das Datum nach dem Ausschalten falsch, und damit wären Historie und Wochenziele falsch. Lösung: Mit WLAN und Internet stellt sich die Uhr selbst. Für den Offline-Fall vergleicht die App die Uhr des Pi mit der des Tablets und warnt bei deutlicher Abweichung, bevor ein Workout startet. Ein RTC-Modul (z. B. DS3231) ist nur bei dauerhaftem Offline-Betrieb nötig |
| **Verbindung zum Tablet** | Das Heim-WLAN genügt, auch wenn das Internet ausfällt. Ganz ohne Router kann der Pi ein eigenes WLAN aufspannen |
| **Altes Tablet** | Der Browser muss aktuell genug sein: Tailwind CSS 4 verlangt mindestens Chrome 111 oder Safari 16.4. Vor Etappe 1 am Gerät prüfen. Vollbild und dauerhaft aktiver Bildschirm werden am Tablet eingestellt, bei Android z. B. über eine Kiosk-Browser-App |
| Stromausfall | SQLite im WAL-Modus mit `synchronous=FULL`, damit gespeicherte Sätze sicher auf der Karte sind |
| Backup | täglicher systemd-Timer, 14 Stände; empfohlen auf USB-Stick, weil SD-Karten ausfallen |
| Leistung | keine Hintergrundbilder, Unschärfe-Effekte oder Animationsbibliothek; Schriften aus dem System |
| Texteingabe | Zahlen über eigenen Ziffernblock, Namen über die Bildschirmtastatur des Tablets |
| Zugriff | Standard ist `localhost`. Für das Tablet wird der Server über eine Einstellung (`HOST`) im Heimnetz freigegeben. Da es kein Login gibt, kann dann jedes Gerät in diesem WLAN alle Profile sehen und ändern. Keine Portfreigabe ins Internet |

Auf dem Pi selbst wurde noch nichts getestet. Build und Tests liefen auf Windows (x64).

## 10. Risiken

| Risiko | Gegenmassnahme |
|---|---|
| Beim Abbau geht genutzter Code verloren | Import-Graph vor jedem Löschen, Typecheck, Tag `legacy-final` |
| WLAN bricht während des Trainings ab | Eingaben bleiben auf dem Tablet sichtbar, die App zeigt die Störung an und speichert erneut, sobald der Pi erreichbar ist |
| Browser des Tablets ist zu alt | früh testen; Ausweg: aktueller Browser, anderes Gerät oder Bildschirm direkt am Pi |
| `node:sqlite` ändert sich | Node-Version festschreiben, Zugriff an einer Stelle |
| AGPL-3.0 | Lizenz und Urheberangaben bleiben. Wer die App anderen über ein Netzwerk bereitstellt, muss ihnen den Quellcode anbieten |

## 11. Offene Entscheidungen

Ohne Rückmeldung gilt die Empfehlung.

| # | Frage | Empfehlung |
|---|---|---|
| A | Gibt es echte Trainingsdaten im Browser? | **entschieden:** nein, Migration entfällt |
| B | Hat der Pi Internet oder eine Hardware-Uhr? | **entschieden:** WLAN möglich, die App muss auch offline laufen |
| C | Welcher Bildschirm? | **voraussichtlich** altes Tablet mit Touch, das die App vom Pi abruft; Samsung SM-T510 (Galaxy Tab A 10.1, 2019). Zielformat zusätzlich 1280 × 800 (quer); Chrome-Version am Gerät noch prüfen |
| D | Levelkurve verlängern? | ja, damit Level 12 bei drei Trainings pro Woche etwa ein Jahr braucht |
| E | Was zählt als Rekord? | höheres Gewicht, bei Körpergewicht mehr Wiederholungen; das erste Mal zählt nicht; 50 XP je Übung mit Rekord |
| F | «7-Tage-Streak» ersetzen? | ja, durch «Wochenziel erreicht»; dazu 10 h, 50 h und 10 Rekorde |
| G | Geräte-Inventar entfernen? | ja, die Geräteart bleibt als Feld der Übung |
| H | Docker entfernen? | ja, systemd genügt |
