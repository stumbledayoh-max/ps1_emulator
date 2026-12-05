#!/usr/bin/env bash
# Checa o código gerado (PSP e PS2) contra os headers OFICIAIS do PSPSDK, PS2SDK e gsKit.
# Não precisa da toolchain MIPS: usa gcc do host com -fsyntax-only, o que pega erros de
# declaração, assinatura e macro que só aparecem com os headers reais.
#
# Uso: PSPSDK_DIR=... PS2SDK_DIR=... GSKIT_DIR=... tests/sdk_headers_check.sh
set -euo pipefail

HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
PSPSDK_DIR=${PSPSDK_DIR:-/tmp/pspsdk}
PS2SDK_DIR=${PS2SDK_DIR:-/tmp/ps2sdk}
GSKIT_DIR=${GSKIT_DIR:-/tmp/gskit}
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

for d in "$PSPSDK_DIR" "$PS2SDK_DIR" "$GSKIT_DIR"; do
  [ -d "$d" ] || { echo "falta o diretório $d (clone do SDK)"; exit 2; }
done

dirs_with_headers() { find "$@" -name '*.h' -exec dirname {} \; | sort -u | sed 's/^/-I/'; }
# Erros que o GCC 14 (toolchains ps2dev/pspdev atuais) já trata como erro por padrão.
ERRS="-Werror=incompatible-pointer-types -Werror=int-conversion -Werror=implicit-function-declaration -Werror=return-type"
PSP_INC=$(dirs_with_headers "$PSPSDK_DIR/src")
PS2_INC=$(dirs_with_headers "$PS2SDK_DIR/common" "$PS2SDK_DIR/ee" "$GSKIT_DIR/ee")

python3 "$ROOT/cli/psceng.py" export "$ROOT/examples/scripts_demo/project.json" --target psp -o "$WORK/psp" >/dev/null
python3 "$ROOT/cli/psceng.py" export "$ROOT/examples/scripts_demo/project.json" --target ps2 -o "$WORK/ps2" >/dev/null

fails=0
for f in "$WORK"/psp/*.c; do
  # shellcheck disable=SC2086
  gcc -std=gnu11 -fsyntax-only -Wall $ERRS -Wno-unused-parameter -I"$WORK/psp" $PSP_INC "$f" 2>"$WORK/err.txt" \
    || { fails=$((fails+1)); echo "PSP ERRO: $(basename "$f")"; head -5 "$WORK/err.txt"; }
done
for f in "$WORK"/ps2/*.c; do
  # shellcheck disable=SC2086
  gcc -std=gnu11 -D_EE -fsyntax-only -Wall $ERRS -Wno-unused-parameter -I"$WORK/ps2" $PS2_INC "$f" 2>"$WORK/err.txt" \
    || { fails=$((fails+1)); echo "PS2 ERRO: $(basename "$f")"; head -5 "$WORK/err.txt"; }
done

# Makefiles: dry-run (make -n) confere includes e regras contra o SDK real, sem toolchain.
# O PSPSDK é simulado com lib/build.mak do repositório do pspsdk (psp-config não existe aqui).
FAKE_PSP="$WORK/fake-pspsdk"
mkdir -p "$FAKE_PSP/lib"
cp "$PSPSDK_DIR/src/base/build.mak" "$FAKE_PSP/lib/build.mak"
if ! make -s -n -C "$WORK/psp" PSPSDK="$FAKE_PSP" >"$WORK/make_psp.txt" 2>&1; then
  fails=$((fails+1)); echo "PSP Makefile (dry-run) ERRO:"; tail -5 "$WORK/make_psp.txt"
fi
if ! make -s -n -C "$WORK/ps2" PS2SDK="$PS2SDK_DIR" >"$WORK/make_ps2.txt" 2>&1; then
  fails=$((fails+1)); echo "PS2 Makefile (dry-run) ERRO:"; tail -5 "$WORK/make_ps2.txt"
fi

if [ "$fails" -ne 0 ]; then echo "SDK headers/Makefiles: $fails erro(s)"; exit 1; fi
echo "SDK headers e Makefiles: OK (PSP e PS2)"
