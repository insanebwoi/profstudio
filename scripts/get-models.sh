#!/usr/bin/env bash
# Downloads the models ProfStudio needs into models/ (skips what is already there).
#   buffalo_l: face finder, accurate face codes, age estimate (InsightFace, non-commercial licence)
#   buffalo_s: small face codes (the same model phones run in the browser)
#   clip: image half of CLIP for word search (Xenova/clip-vit-base-patch32, quantised)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p models/buffalo_l models/buffalo_s models/clip
get_pack() {  # $1 = buffalo_l | buffalo_s, then the files to keep
  local pack=$1; shift
  local missing=0
  for f in "$@"; do [ -f "models/$pack/$f" ] || missing=1; done
  [ $missing = 1 ] || return 0
  echo "Downloading $pack…"
  curl -fsSL --retry 5 -C - -o "models/$pack.zip" "https://github.com/deepinsight/insightface/releases/download/v0.7/$pack.zip"
  for f in "$@"; do unzip -o -j -q "models/$pack.zip" "*$f" -d "models/$pack/"; done
  rm -f "models/$pack.zip"
}
get_pack buffalo_l det_10g.onnx w600k_r50.onnx genderage.onnx
get_pack buffalo_s det_500m.onnx w600k_mbf.onnx
if [ ! -f models/clip/vision_model_quantized.onnx ]; then
  echo "Downloading CLIP (word search)…"
  curl -fsSL --retry 5 -o models/clip/vision_model_quantized.onnx \
    https://huggingface.co/Xenova/clip-vit-base-patch32/resolve/main/onnx/vision_model_quantized.onnx
fi
echo "Models ready."
