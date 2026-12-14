#!/bin/zsh
# Publish the latest face index to the website.
# Exports the studio's index into site-data/, commits it and pushes to GitHub;
# Vercel rebuilds the site from GitHub automatically.
set -e
cd "$(dirname "$0")"
export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
git pull -q --rebase --autostash || true      # the hourly update may have pushed in the meantime
.venv/bin/python -m profstudio.export site-data
git add site-data site-models
if git diff --cached --quiet; then echo "Nothing new to publish."; exit 0; fi
git commit -q -m "Update photo index ($(date '+%d %b %Y %H:%M'))"
git push -q
echo "Pushed. The website updates in about a minute."
