#!/usr/bin/env bash
# Instala el motor de voz en Linux o WSL2 con GPU NVIDIA. No compila nada.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v uv >/dev/null; then
  echo "Falta uv. Instálalo con: curl -LsSf https://astral.sh/uv/install.sh | sh" >&2
  exit 1
fi
if ! command -v nvidia-smi >/dev/null; then
  echo "AVISO: no encuentro nvidia-smi. Se instalará igual, pero el servidor necesita la GPU." >&2
fi

[ -d .venv ] || uv venv --python 3.12 .venv
PY=.venv/bin/python
FLASH="https://github.com/Dao-AILab/flash-attention/releases/download/v2.8.3/flash_attn-2.8.3%2Bcu12torch2.8cxx11abiTRUE-cp312-cp312-linux_x86_64.whl"

# torch 2.8 + flash-attn 2.8.3: la combinación tiene binario oficial ya compilado.
uv pip install --python $PY torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu128
uv pip install --python $PY "flash-attn @ $FLASH" nano-vllm-voxcpm==2.0.5 torchcodec==0.7.0 -r requirements.txt
$PY -c "import torch; print('torch', torch.__version__, '| GPU visible:', torch.cuda.is_available())"
