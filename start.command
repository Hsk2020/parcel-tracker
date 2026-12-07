#!/bin/bash
# HSK Games — double-click to start, then open http://localhost:3000
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install it once from https://nodejs.org (LTS), then run this again."
  read -r -p "Press Enter to close."
  exit 1
fi
(sleep 1; open http://localhost:3000 >/dev/null 2>&1) &
echo "HSK Games is starting at http://localhost:3000 — keep this window open while you play."
node server.js
