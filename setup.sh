#!/bin/zsh
# One-time setup: Python environment + face models (InsightFace buffalo_l, ~190 MB kept).
set -e
cd "$(dirname "$0")"
export DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib
[ -d .venv ] || python3.12 -m venv .venv
.venv/bin/pip install -q --upgrade pip
.venv/bin/pip install -q -r requirements.txt
if [ ! -f models/buffalo_l/w600k_r50.onnx ]; then
  mkdir -p models && cd models
  curl -L -o buffalo_l.zip https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip
  unzip -o -q buffalo_l.zip -d buffalo_l && rm buffalo_l.zip
  [ -d buffalo_l/buffalo_l ] && mv buffalo_l/buffalo_l/* buffalo_l/ && rmdir buffalo_l/buffalo_l
  rm -f buffalo_l/1k3d68.onnx buffalo_l/2d106det.onnx buffalo_l/genderage.onnx
  cd ..
fi
if [ ! -f models/buffalo_s/w600k_mbf.onnx ]; then
  mkdir -p models && cd models
  curl -L -o buffalo_s.zip https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_s.zip
  unzip -o -q buffalo_s.zip -d buffalo_s && rm buffalo_s.zip
  [ -d buffalo_s/buffalo_s ] && mv buffalo_s/buffalo_s/* buffalo_s/ && rmdir buffalo_s/buffalo_s
  rm -f buffalo_s/1k3d68.onnx buffalo_s/2d106det.onnx buffalo_s/genderage.onnx
  cd ..
fi
echo "Ready. Start with ./run.sh"
