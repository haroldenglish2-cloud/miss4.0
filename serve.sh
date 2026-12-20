#!/bin/bash
# Serves My Career Journey on THIS Mac only (127.0.0.1). Nothing else on the network can reach it.
# Usage: ./serve.sh            (default port 8921)
#        ./serve.sh 9000       (another port)
PORT="${1:-8921}"
cd "$(dirname "$0")" || exit 1
echo "My Career Journey: open http://127.0.0.1:${PORT}/ in Safari or Chrome on this Mac. Press Ctrl+C to stop."
exec python3 -m http.server "$PORT" --bind 127.0.0.1
