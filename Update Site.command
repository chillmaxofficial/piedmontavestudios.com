#!/bin/zsh -l
# Double-click me after adding or changing comics, news, banners or settings.
cd "$(dirname "$0")"
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js isn't installed. Get it from https://nodejs.org then double-click this again."
  read -k1; exit 1
fi
node engine/build.mjs || { echo "Build failed — see the message above."; read -k1; exit 1; }
echo "  Opening a preview in your browser…"
( sleep 1; open "http://localhost:8080" ) &
node engine/serve.mjs
