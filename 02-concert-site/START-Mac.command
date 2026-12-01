#!/bin/bash
# macOS launcher — double-click this file in Finder.
# Starts a local web server for this folder and opens the site in your browser.

cd "$(dirname "$0")" || exit 1

clear
echo "Starting the concert site on this computer…"
echo ""

if command -v node >/dev/null 2>&1; then
  exec node server.cjs
elif command -v python3 >/dev/null 2>&1; then
  exec python3 server.py
else
  echo "Neither Node.js nor Python 3 was found on this computer."
  echo "Opening the site directly instead (no local server, but everything still works)."
  open index.html
  echo ""
  echo "You can close this window."
  read -r -p "Press Enter to close…" _
fi
