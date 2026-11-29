#!/bin/zsh
# Build the Vercel site from the studio's current index and deploy it.
#   ./deploy.sh            → production deploy
#   ./deploy.sh preview    → preview URL only
# Uses its own Vercel login (separate account) kept in ~/.profstudio-vercel, so your
# other Vercel projects/account are untouched. First time: ./deploy.sh login
set -e
cd "$(dirname "$0")"
ROOT=$PWD
OUT=${PROFSTUDIO_DEPLOY_DIR:-$HOME/.profstudio-deploy/profstudio}
VC=(npx -y vercel@latest --global-config "$HOME/.profstudio-vercel")
export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib

if [ "$1" = "login" ]; then "${VC[@]}" login; exit; fi

mkdir -p "$OUT"
rm -rf "$OUT/public" "$OUT/api" "$OUT/data"
mkdir -p "$OUT/public/models" "$OUT/api"
rsync -a --exclude '.DS_Store' web/ "$OUT/public/"
cp models/buffalo_s/det_500m.onnx models/buffalo_s/w600k_mbf.onnx "$OUT/public/models/"
cp cloud/api/index.js "$OUT/api/index.js"
cp cloud/vercel.json cloud/package.json "$OUT/"
.venv/bin/python -m profstudio.export "$OUT/data"

cd "$OUT"
if [ "$1" = "preview" ]; then "${VC[@]}" deploy --yes; else "${VC[@]}" deploy --prod --yes; fi
