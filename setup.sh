#!/bin/zsh
# One-time setup: Python environment + models (face finder, face codes, age, word search).
set -e
cd "$(dirname "$0")"
export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
[ -d .venv ] || python3.12 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r requirements.txt
bash scripts/get-models.sh
echo "Ready. Start with ./run.sh"
