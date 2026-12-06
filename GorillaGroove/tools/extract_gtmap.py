#!/usr/bin/env python3
"""
Extrai mapas (.gtmap) e chapéus (.hat) do Gorilla Tag (AssetBundles Unity)
para formatos que o Godot importa: .obj (malhas) + .png (texturas) + manifest.json.

Os arquivos .gtmap/.hat são ZIPs contendo um AssetBundle Unity (*_pc).
Este script usa UnityPy (pip install UnityPy) para ler o bundle e exportar:
  - cada Mesh  -> <nome>.obj
  - cada Texture2D -> <nome>.png
  - hierarquia de GameObjects com posição/rotação/escala -> manifest.json
  - preview.png + package.json (metadados originais)

Uso:
    python3 tools/extract_gtmap.py <arquivo.gtmap|arquivo.hat> <pasta_saida>

O manifest.json é lido pelo Godot (scripts/map_builder.gd e accessories.gd)
para reconstruir o mapa/chapéu original dentro do jogo.

Desenvolvedor: FillDrez
"""
import json
import math
import os
import shutil
import sys
import zipfile
from pathlib import Path

import UnityPy


def quat_to_euler(x, y, z, w):
    """Quatérnio Unity (x,y,z,w) -> euler em graus (ordem YXZ, igual ao Unity)."""
    # Converte para matriz e extrai YXZ
    xx, yy, zz = x * x, y * y, z * z
    xy, xz, yz = x * y, x * z, y * z
    wx, wy, wz = w * x, w * y, w * z
    m00 = 1 - 2 * (yy + zz); m01 = 2 * (xy - wz); m02 = 2 * (xz + wy)
    m10 = 2 * (xy + wz);     m11 = 1 - 2 * (xx + zz); m12 = 2 * (yz - wx)
    m20 = 2 * (xz - wy);     m21 = 2 * (yz + wx);     m22 = 1 - 2 * (xx + yy)
    # YXZ: pitch (X) = atan2(-m12, m22)... aproximação suficiente p/ mapas
    pitch = math.degrees(math.atan2(-m12, m22))
    yaw = math.degrees(math.atan2(m02, m00))
    roll = math.degrees(math.atan2(m10, m11))
    return [pitch, yaw, roll]


def extract_bundle(bundle_path: Path, out_dir: Path) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    env = UnityPy.load(str(bundle_path))

    meshes = {}    # path_id -> {name, obj_file}
    textures = {}  # path_id -> {name, png_file}
    objects = {}   # path_id -> UnityPy object wrapper

    for obj in env.objects:
        objects[obj.path_id] = obj

    # 1) Exporta malhas e texturas
    for obj in env.objects:
        if obj.type.name == "Mesh":
            data = obj.read()
            name = (data.m_Name or f"mesh_{obj.path_id}").strip() or f"mesh_{obj.path_id}"
            safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in name)
            obj_file = out_dir / f"{safe}.obj"
            try:
                content = data.export()
                if content:
                    obj_file.write_text(content, encoding="utf-8")
                    meshes[obj.path_id] = {"name": name, "file": obj_file.name}
                    print(f"  mesh: {name} -> {obj_file.name}")
            except Exception as e:
                print(f"  [aviso] mesh {name} falhou: {e}")
        elif obj.type.name == "Texture2D":
            data = obj.read()
            name = (data.m_Name or f"tex_{obj.path_id}").strip() or f"tex_{obj.path_id}"
            safe = "".join(c if c.isalnum() or c in "-_." else "_" for c in name)
            png_file = out_dir / f"{safe}.png"
            try:
                img = data.image
                if img:
                    img.save(str(png_file))
                    textures[obj.path_id] = {"name": name, "file": png_file.name}
                    print(f"  textura: {name} ({data.m_Width}x{data.m_Height})")
            except Exception as e:
                print(f"  [aviso] textura {name} falhou: {e}")

    # 2) Hierarquia: GameObject -> Transform (posição/rotação/escala) + MeshFilter
    #    UnityPy: Transform tem m_GameObject (PPtr), m_Children, m_Father
    def read_transform(path_id):
        obj = objects.get(path_id)
        if obj is None or obj.type.name not in ("Transform", "RectTransform"):
            return None
        return obj.read()

    items = []
    for obj in env.objects:
        if obj.type.name != "GameObject":
            continue
        go = obj.read()
        go_name = getattr(go, "m_Name", None) or getattr(go, "name", None) or "object"
        # Componentes do GameObject
        mesh_filter = None
        mesh_renderer = None
        transform = None
        try:
            for comp in go.m_Components:
                cobj = objects.get(comp.m_PathID if hasattr(comp, "m_PathID") else comp.path_id)
                if cobj is None:
                    continue
                if cobj.type.name == "MeshFilter":
                    mesh_filter = cobj.read()
                elif cobj.type.name == "MeshRenderer":
                    mesh_renderer = cobj.read()
                elif cobj.type.name in ("Transform", "RectTransform"):
                    transform = cobj.read()
        except Exception:
            pass
        if transform is None:
            continue

        # Posição/rotação/escala locais + hierarquia (sobe até a raiz)
        pos = [0.0, 0.0, 0.0]
        rot = [0.0, 0.0, 0.0]
        scale = [1.0, 1.0, 1.0]
        chain = []
        t = transform
        guard = 0
        while t is not None and guard < 32:
            chain.append(t)
            try:
                father = t.m_Father
                t = read_transform(father.m_PathID) if father else None
            except Exception:
                t = None
            guard += 1
        # Aplica da raiz até o objeto (ordem inversa da cadeia)
        # (aproximação: soma posições e multiplica escalas — suficiente p/ mapas simples)
        for t in reversed(chain):
            try:
                p = t.m_LocalPosition
                pos = [pos[0] + p.x, pos[1] + p.y, pos[2] + p.z]
                s = t.m_LocalScale
                scale = [scale[0] * s.x, scale[1] * s.y, scale[2] * s.z]
                r = t.m_LocalRotation
                rot = quat_to_euler(r.x, r.y, r.z, r.w)
            except Exception:
                pass

        item = {
            "object": go_name,
            "position": [round(v, 4) for v in pos],
            "rotation_deg": [round(v, 2) for v in rot],
            "scale": [round(v, 4) for v in scale],
            "mesh": None,
            "mesh_file": None,
        }
        if mesh_filter is not None:
            try:
                mid = mesh_filter.m_Mesh.m_PathID
                if mid in meshes:
                    item["mesh"] = meshes[mid]["name"]
                    item["mesh_file"] = meshes[mid]["file"]
            except Exception:
                pass
        # Cor do material (se houver MeshRenderer com material simples)
        if mesh_renderer is not None:
            try:
                mats = mesh_renderer.m_Materials
                if mats:
                    mobj = objects.get(mats[0].m_PathID)
                    if mobj is not None and mobj.type.name == "Material":
                        mdata = mobj.read()
                        item["material"] = getattr(mdata, "m_Name", None)
            except Exception:
                pass
        if item["mesh_file"]:
            items.append(item)

    manifest = {
        "objects": items,
        "meshes": list(meshes.values()),
        "textures": list(textures.values()),
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"  manifest.json: {len(items)} objetos com malha")
    return manifest


def extract_package(pkg_path: Path, out_dir: Path) -> dict:
    """Extrai um .gtmap/.hat (zip) e processa o bundle *_pc."""
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = out_dir / "_tmp"
    tmp.mkdir(exist_ok=True)
    with zipfile.ZipFile(pkg_path) as z:
        z.extractall(tmp)

    # package.json + preview
    meta = {}
    pj = tmp / "package.json"
    if pj.exists():
        meta = json.loads(pj.read_text(encoding="utf-8"))
        (out_dir / "package.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    for extra in ("preview.png", "preview_cubemap.png"):
        src = tmp / extra
        if src.exists():
            shutil.copy2(src, out_dir / extra)
            print(f"  {extra} copiado")

    # Bundle PC (preferencial) ou Android
    bundle = None
    for cand in sorted(tmp.iterdir()):
        if cand.is_file() and cand.suffix not in (".json", ".png") and "_pc" in cand.name:
            bundle = cand
            break
    if bundle is None:
        for cand in sorted(tmp.iterdir()):
            if cand.is_file() and cand.suffix not in (".json", ".png"):
                bundle = cand
                break
    if bundle is None:
        print("  [erro] nenhum bundle encontrado no pacote")
        return meta

    print(f"  bundle: {bundle.name} ({bundle.stat().st_size} bytes)")
    manifest = extract_bundle(bundle, out_dir)
    meta["manifest_objects"] = len(manifest["objects"])
    (out_dir / "package.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    shutil.rmtree(tmp, ignore_errors=True)
    return meta


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    pkg = Path(sys.argv[1])
    out = Path(sys.argv[2])
    if not pkg.exists():
        print(f"ERRO: não encontrado: {pkg}")
        return 1
    print(f"📦 {pkg.name} -> {out}/")
    meta = extract_package(pkg, out)
    print(f"✅ concluído: {meta.get('manifest_objects', 0)} objetos extraídos")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
