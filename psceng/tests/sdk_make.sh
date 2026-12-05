#!/usr/bin/env bash
# Roda o `make` do código exportado dentro da imagem oficial do SDK.
#  - instala `make` se a imagem não tiver (exit 127 = comando não encontrado);
#  - grava o log completo em <dir>/make.log;
#  - publica as linhas de erro como anotações do GitHub (::error::) para diagnóstico.
# Uso: tests/sdk_make.sh <dir> <imagem>
set -uo pipefail
DIR=$1
IMAGE=$2
ABS=$(cd "$DIR" && pwd)

docker pull "$IMAGE" >/dev/null || echo "::warning::docker pull $IMAGE falhou"
docker run --rm -v "$ABS:/src" -w /src "$IMAGE" sh -c '
  if ! command -v make >/dev/null 2>&1; then
    echo "make ausente na imagem: instalando"
    (apt-get update -qq && apt-get install -y -qq make) >/dev/null 2>&1 || echo "falha ao instalar make"
  fi
  echo "make: $(command -v make) ($(make --version 2>/dev/null | head -1))"
  make > /src/make.log 2>&1
  rc=$?
  echo "--- fim do make (rc=$rc), últimas 60 linhas:"
  tail -n 60 /src/make.log
  exit $rc
'
rc=$?
grep -nE "error|Error|undefined reference|No such file|No rule|not found" "$ABS/make.log" 2>/dev/null \
  | head -40 | while IFS= read -r line; do echo "::error::$line"; done
exit $rc
