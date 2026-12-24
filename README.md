# LiftShift Home Gym Terminal

Ein kleiner Fitness-Tracker für mehrere Personen im privaten Home Gym. Er läuft auf einem Raspberry Pi 4 und wird am angeschlossenen Bildschirm oder auf einem Tablet bedient. Alles bleibt lokal: kein Konto, keine Cloud, kein Internet nötig.

- **Home:** Profil wählen, Level und Badges vergleichen
- **Workout:** Sätze und Cardio erfassen, pausieren, fortsetzen; jede Eingabe wird automatisch gespeichert
- **Übungen:** gemeinsame Bibliothek
- **Historie:** vergangene Workouts ansehen, korrigieren, fortsetzen und löschen; Fortschritt je Übung
- **Erfolge:** XP, Level, Badges, Bestleistungen, Wochenziel

> **Kein Login:** Wer die Adresse erreicht, kann alle Profile öffnen und ändern. Gib die Anwendung nur im eigenen WLAN frei, nie im Internet.

## Entwicklung

Voraussetzung ist Node.js 26. Unter Windows genügt zum Ausprobieren ein Doppelklick auf `start.cmd`, danach http://localhost:3000 öffnen.

```bash
npm install
npm run dev:server   # Backend auf Port 3000
npm run dev          # zweites Terminal: Frontend auf http://localhost:5173
```

| Befehl | Zweck |
|---|---|
| `npm test` | Tests |
| `npm run build` | Typprüfung, Production-Build nach `dist/` und Quellcode-Archiv |
| `npm start` | Anwendung mit dem gebauten Frontend auf http://localhost:3000 |
| `npm run backup` | Datenbank sichern |
| `npm run restore -- <Datei>` | Backup einspielen |

## Aufbau

| Ordner | Inhalt |
|---|---|
| `frontend/src` | React-Oberfläche |
| `backend/src` | Express-API, liefert auch das Frontend aus |
| `shared` | Typen und Trainingslogik für beide Seiten; XP, Level und Badges stehen in `shared/gamification/rules.ts` |
| `deploy` | systemd-Dienste und Kiosk-Start |
| `data` | Datenbank und Backups, nicht in Git |

XP, Rekorde und Badges werden nach jeder Änderung vollständig aus den Workouts neu berechnet. Deshalb kann nichts doppelt gezählt werden.

### Übungsbilder

Bilder liegen in `frontend/public/images/exercises`. Die erwarteten Dateinamen stehen in der [Liste im selben Ordner](frontend/public/images/exercises/README.md). Fehlt ein Bild, erscheint ein Symbol.

### Datenbank

Beim ersten Start entsteht `data/liftshift.db` mit 15 Startübungen. Schemaänderungen liegen als nummerierte SQL-Dateien in `backend/src/database/migrations` (`002_….sql`, `003_….sql`). Fehlende Migrationen laufen beim Start automatisch, vorher wird die Datenbank gesichert.

## Raspberry Pi einrichten

Getestet wurde bisher unter Windows. Die folgenden Schritte sind für Raspberry Pi OS (64-Bit, mit Desktop) geschrieben. Internet ist nur für Installation und Updates nötig.

**1. Node.js 26 und Git installieren**

```bash
curl -fsSL https://deb.nodesource.com/setup_26.x | sudo -E bash -
sudo apt install -y nodejs git
```

**2. Zeitzone setzen** (nach ihr richten sich Trainingstage und Wochen)

```bash
sudo timedatectl set-timezone Europe/Zurich
```

**3. Anwendung holen und einrichten**

```bash
git clone https://github.com/RobHa93/home-gym-terminal.git ~/liftshift
cd ~/liftshift
chmod +x deploy/*.sh
./deploy/install.sh
```

Das Skript baut die Anwendung und richtet zwei systemd-Dienste ein: `liftshift` startet beim Hochfahren und nach Abstürzen, `liftshift-backup` sichert täglich.

### Variante A: Tablet als Bildschirm

```bash
cp .env.example .env
nano .env                          # HOST=0.0.0.0 eintragen
sudo systemctl restart liftshift
hostname -I                        # zeigt die Adresse des Pi
```

Am Tablet `http://<Adresse des Pi>:3000` öffnen, nicht `localhost`. Das WLAN muss laufen, Internet braucht es nicht. Weise dem Pi im Router eine feste Adresse zu, damit sie gleich bleibt.

- Der Browser muss mindestens Chrome 111 oder Safari 16.4 entsprechen.
- Für Vollbild und dauerhaft aktiven Bildschirm eignet sich auf Android eine Kiosk-App wie Fully Kiosk Browser.

### Variante B: Bildschirm direkt am Pi

Unter Raspberry Pi OS mit dem Fenstermanager labwc:

```bash
sudo raspi-config                  # System Options > Auto Login > Desktop
mkdir -p ~/.config/labwc
echo "$HOME/liftshift/deploy/kiosk.sh &" >> ~/.config/labwc/autostart
sudo reboot
```

Den Kiosk-Modus beendest du mit Alt+F4. Damit der Bildschirm anbleibt, schalte in `raspi-config` unter *Display Options* das *Screen Blanking* aus.

### Uhrzeit ohne Internet

Der Raspberry Pi 4 hat keine eigene Uhr. War er ausgeschaltet und findet danach kein Internet, geht er falsch. Der Home Screen warnt, wenn die Zeit deutlich vom Tablet abweicht; direkt am Pi (Variante B) ist dieser Vergleich nicht möglich. Von Hand stellst du sie so:

```bash
sudo timedatectl set-ntp false
sudo timedatectl set-time "2026-12-24 18:00:00"
sudo timedatectl set-ntp true
```

Läuft der Pi dauerhaft ohne Internet, lohnt sich ein RTC-Modul, z. B. DS3231.

## Backup und Restore

Das tägliche Backup liegt in `data/backups`, die letzten 14 Tage bleiben erhalten. Ob das letzte Backup geklappt hat, zeigt `systemctl status liftshift-backup`.

SD-Karten können ausfallen, sichere deshalb besser auf einen USB-Stick. Binde ihn fest ein, denn unter `/media` erscheint er erst nach der Anmeldung am Desktop. Beispiel für einen mit ext4 formatierten Stick:

```bash
lsblk -f                           # UUID des Sticks ablesen
sudo mkdir -p /mnt/backup
echo "UUID=<UUID> /mnt/backup ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab
sudo mount /mnt/backup
sudo mkdir -p /mnt/backup/liftshift
sudo chown "$USER" /mnt/backup/liftshift
```

Trage danach in `.env` die Zeile `BACKUP_DIR=/mnt/backup/liftshift` ein.

Sichern und wiederherstellen von Hand:

```bash
npm run backup                     # sofort sichern

sudo systemctl stop liftshift      # wiederherstellen
npm run restore -- data/backups/liftshift-2026-12-24.db
sudo systemctl start liftshift
```

Vor dem Wiederherstellen wird das Backup geprüft und der bisherige Stand als Kopie neben der Datenbank abgelegt.

## Updates

```bash
cd ~/liftshift
npm run backup
git pull
./deploy/install.sh
```

## Fehlersuche

```bash
systemctl status liftshift
journalctl -u liftshift -n 50
```

## Lizenz und Herkunft

Veränderte Fassung (2026) von [LiftShift](https://github.com/aree6/LiftShift), ursprünglich entwickelt von Areeb (aree6). Lizenz: AGPL-3.0, siehe [LICENSE](LICENSE) und den vollständigen Text in [COPYING](COPYING).

Wer die App über ein Netzwerk nutzt, hat Anspruch auf ihren Quellcode (Abschnitt 13). Dafür gibt es auf dem Home Screen **Info & Quellcode** mit Lizenztext und ZIP-Download direkt vom Pi. `npm run build` und damit auch `deploy/install.sh` erzeugen das Archiv jedes Mal neu, ohne `node_modules`, `.env`, Datenbank und Backups. **Nach jeder Änderung am Code neu bauen**, damit Archiv und laufende App übereinstimmen.

Neue Dateien im Hauptverzeichnis müssen in `scripts/sourceArchive.ts` eingetragen werden.
