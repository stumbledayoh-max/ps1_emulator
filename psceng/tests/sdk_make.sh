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
docker run --rm --user root -v "$ABS:/src" -w /src "$IMAGE" sh -c '
  if ! command -v make >/dev/null 2>&1; then
    echo "make ausente na imagem: $(head -1 /etc/os-release 2>/dev/null)"
    if command -v apt-get >/dev/null 2>&1; then
      apt-get update -qq && apt-get install -y -qq make || echo "apt-get falhou"
    elif command -v apk >/dev/null 2>&1; then
      apk add --no-cache make || echo "apk falhou"
    else
      echo "sem apt-get nem apk para instalar make"
    fi
  fi
  echo "make: $(command -v make) ($(make --version 2>/dev/null | head -1))"
  make > /src/make.log 2>&1
  rc=$?
  [ "$rc" -eq 127 ] && echo "make não executou (rc=127): $(cat /src/make.log)"
  echo "--- fim do make (rc=$rc), últimas 60 linhas:"
  tail -n 60 /src/make.log
  exit $rc
'
rc=$?
grep -nE "error|Error|undefined reference|No such file|No rule|not found" "$ABS/make.log" 2>/dev/null \
  | head -40 | while IFS= read -r line; do echo "::error::$line"; done
exit $rc
