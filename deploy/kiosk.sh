#!/usr/bin/env bash
# Startet Chromium im Kiosk-Modus, sobald die Anwendung antwortet.
env_file="$(dirname "$0")/../.env"
# shellcheck source=/dev/null
[[ -f $env_file ]] && source "$env_file"

host=${HOST:-127.0.0.1}
[[ $host == 0.0.0.0 ]] && host=127.0.0.1
url="http://$host:${PORT:-3000}"
until curl --silent --fail --output /dev/null "$url"; do sleep 1; done

browser=$(command -v chromium || command -v chromium-browser)
exec "$browser" --kiosk --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble "$url"
