#!/bin/zsh
# Start ProfStudio. Open http://localhost:8765/studio.html on this computer;
# phones on the same Wi-Fi can use the address shown under "Share".
cd "$(dirname "$0")"
export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
[ -f .env ] && set -a && source ./.env && set +a
PORT=${PROFSTUDIO_PORT:-8765}
exec .venv/bin/python -m uvicorn profstudio.server:app --host 0.0.0.0 --port $PORT --log-level warning
