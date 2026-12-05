#!/usr/bin/env python3
"""
PsEng CLI — exporta projetos do editor para código C de PSP e PS2.

Uso:
  psceng.py init <pasta> [--name NOME]
  psceng.py export <projeto.json> --target {host,psp,ps2} -o <saida>
  psceng.py run <projeto.json> [--frames N] [--out PASTA]   (compila e roda no PC)

Formato do projeto (psceng-project, version 1):
  {
    "format": "psceng-project", "version": 1,
    "name": "Demo", "mainScene": "main",
    "scenes": { "main": { "nodes": [ {id, name, type, parent, pos, rot, scale,
                                       shape, size, color, alpha, fov, controllable} ] } }
  }
Tipos de nó: node | rect2d | camera2d | mesh3d | camera3d | sprite2d | body2d | tilemap2d
  sprite2d: texture, frames (quadros lado a lado no atlas), fps
  tilemap2d: texture (atlas), tile (tamanho), map (lista de linhas: '.' vazio, '0'-'9', 'A'-'Z')
Assets: "assets": {nome: "data:image/png;base64,..." | "caminho/relativo.png"}
Scripts: "scripts": {
  "blocks": [ {"on": "ready"|"update", "body": [comandos]} ],   (bloquinhos -> Lua)
  "lua": "código Lua",                                           (Lua escrito à mão)
  "cpp": "código C++ (game_logic.cpp)"                           (compilado no jogo)
}
  comandos: set_pos, move, set_vel, if_pressed, if_grounded, print
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import base64

from pngdec import decode_png, PngError

HERE = os.path.dirname(os.path.abspath(__file__))
RUNTIME = os.path.normpath(os.path.join(HERE, "..", "runtime"))

TYPE_MAP = {
    "node": "PS_T_NODE",
    "rect2d": "PS_T_RECT2D",
    "camera2d": "PS_T_CAMERA2D",
    "mesh3d": "PS_T_MESH3D",
    "camera3d": "PS_T_CAMERA3D",
    "sprite2d": "PS_T_SPRITE2D",
    "body2d": "PS_T_BODY2D",
    "tilemap2d": "PS_T_TILEMAP2D",
}
BODY_MAP = {"static": "PS_BODY_STATIC", "dynamic": "PS_BODY_DYNAMIC"}
SHAPE_MAP = {"cube": "PS_SHAPE_CUBE", "plane": "PS_SHAPE_PLANE"}
TARGETS = {
    # alvo: (largura, altura, plataforma .c, copia do núcleo)
    "host": (480, 272, "pse_host.c"),
    "psp": (480, 272, "pse_psp.c"),
    "ps2": (640, 448, "pse_ps2.c"),
}


class PsEngError(Exception):
    pass


def ident(name):
    s = re.sub(r"[^0-9A-Za-z_]", "_", name)
    if not s or s[0].isdigit():
        s = "_" + s
    return s


def cstr(s):
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


def cstr_nl(s):
    """String C com '\\n' escapado (para mapas de tiles)."""
    return cstr(s).replace("\n", "\\n")


def f(v):
    return repr(float(v)) + "f" if not float(v).is_integer() else f"{float(v):.1f}f"


def vec(v, n, default):
    v = list(v) if isinstance(v, (list, tuple)) else []
    v = (v + default[len(v):])[:n]
    return "{" + ", ".join(f(x) for x in v) + "}"


def color_hex(c, alpha=255):
    c = (c or "#ffffff").lstrip("#")
    if len(c) != 6:
        raise PsEngError(f"cor inválida: #{c}")
    a = max(0, min(255, int(alpha)))
    return f"0x{a:02X}{c.upper()}u"


def order_nodes(nodes, scene_name):
    """Ordena nós com pai antes do filho e converte ids em índices."""
    by_id = {}
    for n in nodes:
        nid = n.get("id") or n.get("name")
        if nid in by_id:
            raise PsEngError(f"cena '{scene_name}': id duplicado '{nid}'")
        by_id[nid] = n
    out, index, visiting = [], {}, set()

    def visit(nid):
        if nid in index:
            return
        if nid in visiting:
            raise PsEngError(f"cena '{scene_name}': ciclo de hierarquia em '{nid}'")
        visiting.add(nid)
        n = by_id[nid]
        p = n.get("parent")
        if p not in (None, ""):
            if p not in by_id:
                raise PsEngError(f"cena '{scene_name}': pai '{p}' não existe")
            visit(p)
        index[nid] = len(out)
        out.append(n)
        visiting.discard(nid)

    for nid in by_id:
        visit(nid)
    return out, index


def normalize_map(rows, scene_name, node_name):
    """Valida o mapa de tiles e iguala a largura das linhas (preenche com '.')."""
    if isinstance(rows, str):
        rows = rows.split("\n")
    rows = [r.rstrip("\r") for r in rows if r.strip() != "" or len(rows) == 1]
    if not rows:
        rows = ["."]
    width = max(len(r) for r in rows)
    out = []
    for r in rows:
        for ch in r:
            if not (ch in ". " or ch.isdigit() or ("A" <= ch <= "Z")):
                raise PsEngError(f"tilemap '{node_name}': caractere inválido '{ch}' (use . , 0-9, A-Z)")
        out.append(r.ljust(width, "."))
    return "\n".join(out)


def emit_scene(name, scene, width, height, tex_index):
    nodes, index = order_nodes(scene.get("nodes", []), name)
    ident_name = ident(name)
    lines = [f"static const PsNodeDef ps_nodes_{ident_name}[] = {{"]
    if not nodes:
        lines.append('  { .name = "", .type = PS_T_NODE, .parent = -1, .tex = -1, .scale = {1.0f, 1.0f, 1.0f} },')
    for n in nodes:
        t = n.get("type", "node")
        if t not in TYPE_MAP:
            raise PsEngError(f"cena '{name}': tipo de nó desconhecido '{t}'")
        shape = SHAPE_MAP.get(n.get("shape", "cube"), "PS_SHAPE_CUBE")
        parent = index[n["parent"]] if n.get("parent") not in (None, "") else -1
        tex = -1
        if t in ("sprite2d", "tilemap2d"):
            tname = n.get("texture")
            if tname not in tex_index:
                raise PsEngError(f"nó '{n.get('name')}': textura '{tname}' não existe em assets")
            tex = tex_index[tname]
        body = BODY_MAP.get(n.get("body", "static"), "PS_BODY_STATIC") if t == "body2d" else "0"
        frames = max(1, int(n.get("frames", 1) or 1)) if t == "sprite2d" else 1
        fps = float(n["fps"]) if (t == "sprite2d" and n.get("fps") is not None) else (8.0 if t == "sprite2d" else 0.0)
        tile = int(n.get("tile", 16) or 16) if t == "tilemap2d" else 0
        map_c = "0"
        if t == "tilemap2d":
            map_c = cstr_nl(normalize_map(n.get("map", ""), name, n.get("name")))
        lines.append(
            "  { .name = %s, .type = %s, .shape = %s, .controllable = %d, .body = %s,\n"
            "    .parent = %d, .tex = %d, .frames = %d, .fps = %s, .tile_size = %d, .map = %s,\n"
            "    .pos = %s, .rot = %s, .scale = %s,\n"
            "    .size = %s, .color = %s, .fov = %s },"
            % (
                cstr(n.get("name", "Node")), TYPE_MAP[t], shape,
                1 if n.get("controllable") else 0, body, parent, tex, frames, f(fps), tile, map_c,
                vec(n.get("pos", []), 3, [0, 0, 0]),
                vec(n.get("rot", []), 3, [0, 0, 0]),
                vec(n.get("scale", []), 3, [1, 1, 1]),
                vec(n.get("size", []), 2, [0, 0]),
                color_hex(n.get("color", "#ffffff"), n.get("alpha", 255)),
                f(n.get("fov", 60) or 60),
            )
        )
    lines.append("};")
    count = 0 if not nodes else len(nodes)
    bg = scene.get("clearColor", "#202030")
    lines.append(
        "static const PsSceneDef ps_scene_%s = { .name = %s, .width = %d, .height = %d,\n"
        "    .node_count = %d, .nodes = ps_nodes_%s, .clear_color = %s,\n"
        "    .texture_count = %d, .textures = ps_textures };"
        % (ident_name, cstr(name), width, height, count, ident_name, color_hex(bg), len(tex_index))
    )
    return "\n".join(lines) + "\n"


def load_asset(name, ref, base_dir):
    """Carrega um asset (data URL ou arquivo) como (largura, altura, ARGB uint32[])."""
    try:
        if ref.startswith("data:"):
            head, _, b64 = ref.partition(",")
            data = base64.b64decode(b64)
        else:
            path = os.path.join(base_dir or ".", ref)
            with open(path, "rb") as fh:
                data = fh.read()
        w, h, rgba = decode_png(data)
    except (PngError, OSError, ValueError) as e:
        raise PsEngError(f"asset '{name}': {e}")
    argb = []
    for i in range(0, len(rgba), 4):
        r, g, b, a = rgba[i], rgba[i+1], rgba[i+2], rgba[i+3]
        argb.append((a << 24) | (r << 16) | (g << 8) | b)
    return w, h, argb


def emit_textures(assets, base_dir):
    """Gera arrays de pixels e a tabela ps_textures. Retorna (código, índice por nome)."""
    lines, names, index = [], [], {}
    for k, (name, ref) in enumerate(assets.items()):
        w, h, argb = load_asset(name, ref, base_dir)
        ident_name = ident(name)
        body = ",".join(f"0x{c:08X}u" for c in argb)
        lines.append(f"static const uint32_t ps_tex_{ident_name}[{len(argb)}] = {{{body}}};")
        names.append(f"  {{ .name = {cstr(name)}, .width = {w}, .height = {h}, .pixels = ps_tex_{ident_name} }},")
        index[name] = k
    if not assets:
        names.append("  { .name = \"\", .width = 0, .height = 0, .pixels = 0 },")
    lines.append("static const PsTexture ps_textures[] = {")
    lines += names
    lines.append("};")
    return "\n".join(lines) + "\n", index


def generate_game_data(project, width, height, base_dir=None):
    scenes = project.get("scenes", {})
    if not scenes:
        raise PsEngError("o projeto não tem cenas")
    main = project.get("mainScene")
    if main not in scenes:
        raise PsEngError(f"cena principal '{main}' não existe")
    tex_code, tex_index = emit_textures(project.get("assets", {}), base_dir)
    parts = [
        "/* Gerado pelo PsEng (psceng export). Não edite à mão. */",
        '#include "pseng.h"',
        "",
        tex_code,
    ]
    for name, scene in scenes.items():
        parts.append(emit_scene(name, scene, width, height, tex_index))
    parts.append("const PsSceneDef *pseng_main_scene(void)")
    parts.append("{ return &ps_scene_%s; }" % ident(main))
    return "\n".join(parts) + "\n"


# ---------- scripts ----------

BUTTONS = ["up", "down", "left", "right", "cross", "circle", "start", "select"]
BLOCK_OPS = {"set_pos", "move", "set_vel", "if_pressed", "if_grounded", "print"}


def lua_q(s):
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n") + '"'


def lua_num(v, what):
    try:
        return repr(float(v))
    except (TypeError, ValueError):
        raise PsEngError(f"bloco '{what}': número inválido '{v}'")


def check_node(name, known, op):
    if name not in known:
        raise PsEngError(f"bloco '{op}': nó '{name}' não existe em nenhuma cena")
    return name


def blocks_body(stmts, known, ind):
    out = []
    for st in stmts or []:
        op = st.get("op")
        if op not in BLOCK_OPS:
            raise PsEngError(f"bloco desconhecido '{op}'")
        pad = "  " * ind
        if op == "set_pos":
            out.append(f"{pad}pse.set_pos({lua_q(check_node(st['node'], known, op))}, "
                       f"{lua_num(st.get('x', 0), op)}, {lua_num(st.get('y', 0), op)})")
        elif op == "move":
            out.append(f"{pad}pse.move({lua_q(check_node(st['node'], known, op))}, "
                       f"{lua_num(st.get('dx', 0), op)}, {lua_num(st.get('dy', 0), op)})")
        elif op == "set_vel":
            out.append(f"{pad}pse.set_vel({lua_q(check_node(st['node'], known, op))}, "
                       f"{lua_num(st.get('x', 0), op)}, {lua_num(st.get('y', 0), op)})")
        elif op == "print":
            out.append(f"{pad}pse.print({lua_q(st.get('text', ''))})")
        elif op == "if_pressed":
            b = st.get("button")
            if b not in BUTTONS:
                raise PsEngError(f"botão inválido '{b}' (use {', '.join(BUTTONS)})")
            out.append(f"{pad}if pse.pressed({lua_q(b)}) then")
            out += blocks_body(st.get("body"), known, ind + 1)
            if st.get("else"):
                out.append(f"{pad}else")
                out += blocks_body(st.get("else"), known, ind + 1)
            out.append(f"{pad}end")
        elif op == "if_grounded":
            out.append(f"{pad}if pse.grounded({lua_q(check_node(st['node'], known, op))}) then")
            out += blocks_body(st.get("body"), known, ind + 1)
            if st.get("else"):
                out.append(f"{pad}else")
                out += blocks_body(st.get("else"), known, ind + 1)
            out.append(f"{pad}end")
    return out


def blocks_to_lua(events, known):
    """Converte bloquinhos em Lua. Eventos: ready (1º quadro) e update (todo quadro)."""
    ready, update = [], []
    for ev in events or []:
        on = ev.get("on")
        if on == "ready":
            ready += blocks_body(ev.get("body"), known, 1)
        elif on == "update":
            update += blocks_body(ev.get("body"), known, 1)
        else:
            raise PsEngError(f"evento de bloco desconhecido '{on}' (use ready ou update)")
    lines = ["-- gerado pelo PsEng a partir dos bloquinhos", "function __blocks_ready()"]
    lines += ready
    lines += ["end", "function __blocks_update(dt)"]
    lines += update
    lines += ["end", ""]
    return "\n".join(lines)


def all_node_names(project):
    names = set()
    for sc in project.get("scenes", {}).values():
        for n in sc.get("nodes", []):
            if n.get("name"):
                names.add(n["name"])
    return names


def c_string_lines(text):
    """String C multilinha (cada linha entre aspas, com \\n)."""
    if text is None:
        return "NULL"
    parts = []
    for line in text.split("\n"):
        esc = line.replace("\\", "\\\\").replace('"', '\\"')
        parts.append('  "' + esc + '\\n"')
    return "\n".join(parts)


def script_outputs(project, out_dir):
    """Escreve script_data.c (Lua embutido), game_logic.cpp (se houver) e pse_config.h.
    Retorna dict com flags de build: {'lua': bool, 'cpp': bool}."""
    sc = project.get("scripts") or {}
    known = all_node_names(project)
    lua_parts = []
    if sc.get("blocks"):
        lua_parts.append(blocks_to_lua(sc["blocks"], known))
    if sc.get("lua"):
        lua_parts.append(sc["lua"])
    has_lua = bool(lua_parts)
    has_cpp = bool(sc.get("cpp"))
    lua_text = "\n".join(lua_parts) if has_lua else None
    with open(os.path.join(out_dir, "script_data.c"), "w", encoding="utf-8") as fh:
        fh.write('/* Gerado pelo PsEng: scripts Lua (blocos + Lua do usuário). */\n')
        fh.write('#include <stddef.h>\n')
        if has_lua:
            fh.write("const char *ps_lua_source =\n" + c_string_lines(lua_text) + ";\n")
        else:
            fh.write("const char *ps_lua_source = NULL;\n")
    with open(os.path.join(out_dir, "pse_config.h"), "w", encoding="utf-8") as fh:
        fh.write("/* Gerado pelo PsEng. */\n#define PSE_WITH_LUA %d\n" % (1 if has_lua else 0))
    if has_cpp:
        with open(os.path.join(out_dir, "game_logic.cpp"), "w", encoding="utf-8") as fh:
            fh.write('/* Lógica do jogo em C++ (escrita no editor do PsEng). */\n')
            fh.write('#include "pseng_script.h"\n\n')
            fh.write(sc["cpp"])
            if not sc["cpp"].endswith("\n"):
                fh.write("\n")
    return {"lua": has_lua, "cpp": has_cpp}


def copy_lua(out_dir):
    src = os.path.join(RUNTIME, "third_party", "lua")
    names = []
    for fn in sorted(os.listdir(src)):
        if fn.endswith(".c") or fn.endswith(".h"):
            shutil.copy(os.path.join(src, fn), out_dir)
            if fn.endswith(".c"):
                names.append(fn)
    return names


PSP_MAKEFILE = """# Gerado pelo PsEng. Requer PSPSDK (PSPDEV / PSPSDK no PATH).
TARGET = {target}
OBJS = pseng_core.o {plat} game_data.o
INCDIR = .
CFLAGS = -O2 -G0 -Wall -Wno-unused-parameter
CXXFLAGS = $(CFLAGS) -fno-exceptions -fno-rtti
ASFLAGS = $(CFLAGS)
# EBOOT direto a partir do ELF (sem PRX): caminho mais simples e estável
BUILD_PRX = 0
PSP_EBOOT_TITLE = {title}
PSP_EBOOT = EBOOT.PBP
PSPSDK = $(shell psp-config --pspsdk-path)
LIBS = -lpspgu -lpspctrl -lpspdisplay -lpspdebug -lm
include $(PSPSDK)/lib/build.mak
# build.mak só gera o .elf em `all`; o EBOOT.PBP precisa ser pedido explicitamente.
all: $(PSP_EBOOT)
"""

PS2_MAKEFILE = """# Gerado pelo PsEng. Requer PS2SDK + gsKit (PS2DEV no ambiente).
EE_BIN = {target}.elf
EE_OBJS = pseng_core.o {plat} game_data.o
EE_INCS += -I.
EE_CFLAGS += -O2 -Wall -Wno-unused-parameter
# gsKit/dmaKit ficam fora do PS2SDK: aponte para a instalação do ps2dev.
PS2DEV ?= /usr/local/ps2dev
GSKIT ?= $(PS2DEV)/gsKit
EE_INCS += -I$(GSKIT)/include -I$(GSKIT)/ee/gs/include -I$(GSKIT)/ee/dma/include -I$(GSKIT)/ee/toolkit/include
EE_LDFLAGS += -L$(GSKIT)/lib -L$(GSKIT)/ee/gs/lib -L$(GSKIT)/ee/dma/lib
EE_LIBS = -lgskit -ldmakit -lpad -lc -lm
# O PS2SDK atual instala Makefile.*_sample; versões antigas usavam Makefile.* sem sufixo.
ifneq ($(wildcard $(PS2SDK)/samples/Makefile.pref_sample),)
include $(PS2SDK)/samples/Makefile.pref_sample
include $(PS2SDK)/samples/Makefile.eeglobal_sample
else
include $(PS2SDK)/samples/Makefile.pref
include $(PS2SDK)/samples/Makefile.eeglobal
endif
"""


def copy_runtime(out_dir, target):
    os.makedirs(out_dir, exist_ok=True)
    shutil.copy(os.path.join(RUNTIME, "include", "pseng.h"), out_dir)
    shutil.copy(os.path.join(RUNTIME, "include", "pseng_script.h"), out_dir)
    shutil.copy(os.path.join(RUNTIME, "src", "pseng_core.c"), out_dir)
    shutil.copy(os.path.join(RUNTIME, "src", "pseng_script.c"), out_dir)
    shutil.copy(os.path.join(RUNTIME, "platform", TARGETS[target][2]), out_dir)


def export(project_path, target, out_dir):
    if target not in TARGETS:
        raise PsEngError(f"alvo inválido: {target}")
    try:
        with open(project_path, encoding="utf-8") as fh:
            project = json.load(fh)
    except (OSError, json.JSONDecodeError) as e:
        raise PsEngError(f"não consegui ler o projeto: {e}")
    if project.get("format") != "psceng-project":
        raise PsEngError("arquivo não é um projeto PsEng (format != psceng-project)")
    width, height, _ = TARGETS[target]
    data = generate_game_data(project, width, height, os.path.dirname(os.path.abspath(project_path)))
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "game_data.c"), "w", encoding="utf-8") as fh:
        fh.write(data)
    flags = script_outputs(project, out_dir)
    if target == "host":
        return out_dir
    copy_runtime(out_dir, target)
    lua_objs = []
    if flags["lua"]:
        lua_objs = [fn[:-2] + ".o" for fn in copy_lua(out_dir)]
    extra = " ".join(lua_objs + (["game_logic.o"] if flags["cpp"] else []))
    tname = re.sub(r"[^0-9A-Za-z_]", "_", project.get("name", "game")) or "game"
    plat = TARGETS[target][2]
    if target == "psp":
        mk = PSP_MAKEFILE.format(target=tname, plat=plat[:-2] + ".o", title=project.get("name", "PsEng Game"))
    else:
        mk = PS2_MAKEFILE.format(target=tname, plat=plat[:-2] + ".o")
    mk = mk.replace("game_data.o\n", "game_data.o script_data.o " + extra + "\n", 1)
    mk = mk.replace("pseng_core.o", "pseng_core.o pseng_script.o", 1)
    with open(os.path.join(out_dir, "Makefile"), "w", encoding="utf-8") as fh:
        fh.write(mk)
    return out_dir


def cmd_init(args):
    d = args.dir
    os.makedirs(os.path.join(d, "scenes"), exist_ok=True)
    proj = {
        "format": "psceng-project", "version": 1,
        "name": args.name or os.path.basename(os.path.abspath(d)),
        "mainScene": "main",
        "scenes": {"main": {"clearColor": "#202030", "nodes": [
            {"id": "cam", "name": "Camera", "type": "camera3d", "parent": None,
             "pos": [0, 2, 5], "rot": [-15, 0, 0], "scale": [1, 1, 1], "fov": 60},
        ]}},
    }
    with open(os.path.join(d, "project.json"), "w", encoding="utf-8") as fh:
        json.dump(proj, fh, indent=2, ensure_ascii=False)
    print(f"projeto criado em {d}")


def cmd_export(args):
    out = export(args.project, args.target, args.out)
    print(f"exportado ({args.target}) -> {out}")


def build_host(project_path, exe_path, tmp):
    """Gera os arquivos do alvo host em tmp e compila o binário de teste."""
    export(project_path, "host", tmp)
    with open(project_path, encoding="utf-8") as fh:
        project = json.load(fh)
    has_lua = os.path.exists(os.path.join(tmp, "pse_config.h")) and "PSE_WITH_LUA 1" in open(
        os.path.join(tmp, "pse_config.h")).read()
    has_cpp = os.path.exists(os.path.join(tmp, "game_logic.cpp"))
    cc = os.environ.get("CC", "gcc")
    cxx = os.environ.get("CXX", "g++")
    inc = ["-I", os.path.join(RUNTIME, "include"), "-I", tmp]
    flags = ["-std=c99", "-O2", "-Wall", "-Wno-unused-parameter"]
    objs = []
    c_srcs = [os.path.join(RUNTIME, "src", "pseng_core.c"),
              os.path.join(RUNTIME, "src", "pseng_script.c"),
              os.path.join(RUNTIME, "platform", "pse_host.c"),
              os.path.join(tmp, "game_data.c"),
              os.path.join(tmp, "script_data.c")]
    if has_lua:
        lua_dir = os.path.join(RUNTIME, "third_party", "lua")
        c_srcs += [os.path.join(lua_dir, fn) for fn in sorted(os.listdir(lua_dir)) if fn.endswith(".c")]
        inc += ["-I", lua_dir]
    for src in c_srcs:
        obj = os.path.join(tmp, os.path.basename(src) + ".o")
        extra = ["-DLUA_USE_LINUX"] if (has_lua and os.path.dirname(src).endswith("lua")) else []
        subprocess.run([cc, *flags, *extra, *inc, "-c", src, "-o", obj], check=True)
        objs.append(obj)
    linker = cc
    if has_cpp:
        obj = os.path.join(tmp, "game_logic.o")
        subprocess.run([cxx, "-O2", "-Wall", *inc, "-c", os.path.join(tmp, "game_logic.cpp"), "-o", obj], check=True)
        objs.append(obj)
        linker = cxx
    subprocess.run([linker, "-o", exe_path, *objs, "-lm"], check=True)
    return exe_path


def cmd_build(args):
    with tempfile.TemporaryDirectory() as tmp:
        exe = os.path.join(tmp, "pseng_host")
        build_host(args.project, exe, tmp)
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        shutil.copy(exe, args.out)
    print(f"binário de teste: {args.out}")


def cmd_run(args):
    with tempfile.TemporaryDirectory() as tmp:
        exe = os.path.join(tmp, "pseng_host")
        build_host(args.project, exe, tmp)
        os.makedirs(args.out, exist_ok=True)
        env = dict(os.environ, PSENG_OUT=args.out)
        subprocess.run([exe, str(args.frames)], check=True, env=env)
    print(f"frames em {args.out}")


def main(argv=None):
    p = argparse.ArgumentParser(prog="psceng", description="PsEng CLI (PSP / PS2)")
    sub = p.add_subparsers(dest="cmd", required=True)
    pi = sub.add_parser("init", help="cria um projeto novo")
    pi.add_argument("dir")
    pi.add_argument("--name")
    pi.set_defaults(fn=cmd_init)
    pe = sub.add_parser("export", help="gera código para PSP / PS2")
    pe.add_argument("project")
    pe.add_argument("--target", choices=list(TARGETS), required=True)
    pe.add_argument("-o", "--out", required=True)
    pe.set_defaults(fn=cmd_export)
    pb = sub.add_parser("build", help="compila o binário de teste do PC")
    pb.add_argument("project")
    pb.add_argument("-o", "--out", default="build/pseng_host")
    pb.set_defaults(fn=cmd_build)
    pr = sub.add_parser("run", help="compila e roda no PC para testes")
    pr.add_argument("project")
    pr.add_argument("--frames", type=int, default=180)
    pr.add_argument("--out", default="frames")
    pr.set_defaults(fn=cmd_run)
    args = p.parse_args(argv)
    try:
        args.fn(args)
    except PsEngError as e:
        print(f"erro: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
