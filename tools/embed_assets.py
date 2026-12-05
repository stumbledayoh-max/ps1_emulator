#!/usr/bin/env python3
"""
Pack all PSP runtime assets (official Sony ltn0.pgf & ltn4.pgf fonts,
480x272 PS5 backgrounds, supersampled PS5 tiles & vector icons, and WAV audio)
into psp_native/embedded_assets.h so the native MIPS PRX/ISO boots 100% self-contained!
"""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HB = os.path.join(ROOT, "psp_homebrew")
OUT_H = os.path.join(ROOT, "psp_native", "embedded_assets.h")

FILES = []
for rel in ["ltn0.pgf", "ltn4.pgf", "oneFont.pgf"]:
    p = os.path.join(HB, rel)
    if os.path.exists(p):
        FILES.append((rel, p))

for sub in ["assets", "audio"]:
    folder = os.path.join(HB, sub)
    for fn in sorted(os.listdir(folder)):
        fp = os.path.join(folder, fn)
        if os.path.isfile(fp):
            FILES.append((f"{sub}/{fn}", fp))


def c_ident(name):
    return "asset_" + re.sub(r"[^a-zA-Z0-9_]", "_", name)


with open(OUT_H, "w") as out:
    out.write("/* Auto-generated embedded assets for standalone PSP ELF/PRX/ISO */\n")
    out.write("#pragma once\n#include <stdint.h>\n#include <stddef.h>\n\n")

    entries = []
    for rel, fp in FILES:
        data = open(fp, "rb").read()
        cid = c_ident(rel)
        entries.append((rel, cid, len(data)))
        out.write(f"static const unsigned char {cid}[{len(data)}] = {{\n")
        for i in range(0, len(data), 16):
            chunk = data[i:i + 16]
            hexes = ", ".join(f"0x{b:02x}" for b in chunk)
            out.write(f"    {hexes},\n")
        out.write("};\n\n")

    out.write("typedef struct {\n    const char *name;\n    const unsigned char *data;\n    size_t size;\n} EmbeddedFile;\n\n")
    out.write(f"#define EMBEDDED_FILE_COUNT {len(entries)}\n")
    out.write("static const EmbeddedFile g_embeddedFiles[EMBEDDED_FILE_COUNT] = {\n")
    for rel, cid, sz in entries:
        out.write(f'    {{ "{rel}", {cid}, {sz} }},\n')
    out.write("};\n")

total_kb = sum(sz for _, _, sz in entries) / 1024
print(f"Embedded {len(entries)} files ({total_kb:.1f} KB raw) -> {OUT_H}")
