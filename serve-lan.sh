#!/bin/bash
# Serves My Career Journey to devices on the same Wi-Fi (for her iPhone). Use only on home Wi-Fi.
# The app files contain no personal data; her records live on each device only.
# Offline support will NOT activate over plain http on the LAN (iPhone needs https).
PORT="${1:-8921}"
cd "$(dirname "$0")" || exit 1
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
echo "On her iPhone (same Wi-Fi), open: http://${IP:-<this-mac-ip>}:${PORT}/ in Safari. Ctrl+C to stop."
exec python3 -m http.server "$PORT" --bind 0.0.0.0
