#!/usr/bin/env bash
# Helper script to launch standalone Apogee HTML as an app window
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APOGEE_HTML="${SCRIPT_DIR}/apps/desktop/apogee.html"

if [ ! -f "$APOGEE_HTML" ]; then
    echo "Building standalone apps/desktop/apogee.html..."
    (cd "$SCRIPT_DIR" && npm run build)
fi

if command -v omarchy-launch-webapp >/dev/null 2>&1; then
    exec omarchy-launch-webapp "file://${APOGEE_HTML}" "$@"
elif command -v xdg-open >/dev/null 2>&1; then
    exec xdg-open "file://${APOGEE_HTML}"
else
    echo "Open file://${APOGEE_HTML} in your browser."
fi
