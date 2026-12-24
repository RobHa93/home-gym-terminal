#!/usr/bin/env bash
# Richtet Anwendung und tägliches Backup als systemd-Dienste ein.
# Aufruf aus dem Projektordner, als normaler Benutzer: ./deploy/install.sh
set -euo pipefail

if [[ $EUID -eq 0 ]]; then
  echo "Bitte ohne sudo ausführen. Das Skript fragt selbst nach, wo es nötig ist." >&2
  exit 1
fi

cd "$(dirname "$0")/.."
app_dir=$PWD
node_bin=$(command -v node) || { echo "Node.js fehlt, siehe README." >&2; exit 1; }
if (( $(node -p 'process.versions.node.split(".")[0]') < 26 )); then
  echo "Node.js 26 oder neuer ist nötig, gefunden: $(node --version)" >&2
  exit 1
fi

npm ci
npm run build

for unit in liftshift.service liftshift-backup.service liftshift-backup.timer; do
  sed -e "s|@USER@|$USER|g" -e "s|@DIR@|$app_dir|g" -e "s|@NODE@|$node_bin|g" "deploy/$unit" |
    sudo tee "/etc/systemd/system/$unit" >/dev/null
done

sudo systemctl daemon-reload
sudo systemctl enable liftshift.service
sudo systemctl restart liftshift.service
sudo systemctl enable --now liftshift-backup.timer

echo "Fertig. Status anzeigen: systemctl status liftshift"
