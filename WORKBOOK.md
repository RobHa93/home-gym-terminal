# Workbook: LiftShift Home Gym Terminal

Arbeitsjournal des Umbaus. Der Plan mit der Analyse des alten Stands steht in [docs/REFACTORING_PLAN.md](docs/REFACTORING_PLAN.md), Bedienung und Einrichtung im [README](README.md).

## Status

| Etappe | Stand |
|---|---|
| Phase 1: Analyse und Plan | fertig, freigegeben am 24.12.2026 |
| 0 Vorbereitung | fertig |
| 1 Abbau | fertig |
| 2 Kernlogik und Fehlerkorrekturen | fertig |
| 3 Backend und SQLite | fertig |
| 4 Home und Sessions | fertig |
| 5 Workout | fertig |
| 6 Übungen | fertig |
| 7 Historie | fertig |
| 8 Erfolge und Community | fertig |
| 9 Raspberry Pi | Skripte und Anleitung geschrieben, **auf dem Pi noch nicht getestet** |
| 10 Abnahme | auf dem PC bestanden, **Pi und Tablet offen** |

## Offen: am Gerät prüfen

- [ ] `deploy/install.sh` auf dem Raspberry Pi 4 ausführen
- [ ] Nach Neustart und nach Ziehen des Steckers: Anwendung startet, Training ist noch da
- [ ] Tägliches Backup läuft (`systemctl list-timers liftshift-backup`), Restore einmal durchspielen
- [ ] Tablet SM-T510: Chrome-Version mindestens 111, Bedienung und Geschwindigkeit
- [ ] Uhrzeit nach dem Start ohne Internet

## Arbeitsregeln

- Einfachste Lösung zuerst; keine Funktionen ausserhalb der Anforderungen ohne Rücksprache.
- Vor dem Löschen Abhängigkeiten prüfen. Kein auskommentierter Code, keine doppelten Implementierungen.
- Jede Etappe endet mit Typecheck, Tests, Build und Commit.
- Lizenz und Urheberangaben bleiben erhalten.

## Entscheidungen

| Datum | Entscheidung | Von |
|---|---|---|
| 24.12.2026 | Nur Demodaten vorhanden, keine Migration | Robin |
| 24.12.2026 | WLAN möglich, die App muss auch offline laufen | Robin |
| 24.12.2026 | Voraussichtlich Samsung SM-T510 (Galaxy Tab A 10.1, 2019) als Bildschirm, Zugriff über die Adresse des Pi | Robin |
| 24.12.2026 | Plan freigegeben, damit gelten die Empfehlungen D bis H: längere Levelkurve, Rekordregeln, neue Badges, ohne Geräte-Inventar, ohne Docker | Robin |
| 24.12.2026 | Bearbeiten zwei Geräte dasselbe Workout, gilt der zuerst gespeicherte Stand; das andere Gerät lädt ihn und zeigt einen Hinweis | bei der Umsetzung |
| 24.12.2026 | Nach einem Neustart ist ein laufendes Workout pausiert, gezählt bis zum letzten Lebenszeichen (höchstens 30 Sekunden Abweichung) | bei der Umsetzung |
| 24.12.2026 | Wiederöffnen nimmt XP und Badges des Workouts zurück, bis es erneut abgeschlossen ist | bei der Umsetzung |
| 24.12.2026 | Nutzung durch Nachbarn im Wohnblock, die App bleibt unter AGPL-3.0 mit Quellcode-Download | Robin |
| 24.12.2026 | Übungsbilder als eigene Piktogramme. Die Fotos der Free Exercise DB sind laut Projekt rechtlich ungeklärt | bei der Umsetzung |
| 24.12.2026 | Eigenes Repository `RobHa93/home-gym-terminal`, ohne Verbindung zu den Repositories von anyway404 und aree6 | Robin |
| offen | Zugriff der Nachbarn: nur über das Tablet in einem eigenen WLAN oder mit eigenen Geräten und PIN | Robin |

## Journal

### 24.12.2026: Phase 1

- Repository geklont (`personal-core`, `1d78530`), Ausgangszustand geprüft: 57 Tests grün, 5 Typfehler, 14 Sicherheitsmeldungen.
- Fehler in Gamification und Zeitmodell nachgestellt (Plan, Abschnitt 3).

### 24.12.2026: Umsetzung

- Git und Node.js 26 installiert. Alter Stand als Tag `legacy-final` gesichert. Dieser Tag und die Vorgeschichte liegen nur lokal auf Robins PC, das Repository beginnt mit dem fertigen Umbau.
- 698 Dateien entfernt. Der Quellcode umfasst noch rund 4'500 Zeilen einschliesslich Tests (vorher rund 54'900), die Auslieferung 0,7 MB (vorher 32,6 MB).
- Logik neu in `shared/`, Backend mit Express und eingebautem SQLite, neue Oberfläche mit fünf Bereichen.
- Code-Review: 15 Befunde, alle behoben. Darunter: Überschreiben durch ein zweites Gerät, Restore bei beschädigter Datenbank, nachträglich gestellte Uhr, Absturz auf älteren Tablets.
- Geprüft mit 62 automatischen Tests und einem Durchlauf in Microsoft Edge gegen den echten Server: kompletter Trainingsablauf, Serverabsturz, WLAN-Ausfall, zwei Geräte, vier Bildschirmgrössen von 1024 × 600 bis 1920 × 1080. Der Browserdurchlauf war ein einmaliges Skript und liegt nicht im Repository.

### 24.12.2026: Lizenz, Übungsbilder, Windows-Start

- Home Screen: «Info & Quellcode» mit Herkunft, vollständigem AGPL-Text, Lizenzen der Bibliotheken und ZIP-Download vom eigenen Server.
- Das Archiv entsteht bei jedem `npm run build`. Geprüft: Es lässt sich entpacken, bauen und testen und erzeugt wieder dasselbe Archiv.
- Übungen haben ein Bild (Migration 002). 16 Piktogramme liegen bei, die Dateiliste steht in `frontend/public/images/exercises/README.md`. Neue Startübung: Bankdrücken.
- `start.cmd` startet die App unter Windows ohne Einrichtung.
- 66 automatische Tests und der Browserdurchlauf bestanden.
