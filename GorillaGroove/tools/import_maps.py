#!/usr/bin/env python3
"""
Importa os zips originais do Gorilla Groove (mapas, acessórios, rig IK)
para dentro do projeto Godot.

Uso:
    python3 tools/import_maps.py <pasta_com_os_zips>

O script:
  1. Extrai cada .zip
  2. Classifica os arquivos por tipo (modelos, cenas, texturas, scripts...)
  3. Copia para godot/assets/{maps,accessories,rig,textures}/
  4. Gera um relatório (import_report.md) com o que foi encontrado

Formatos suportados pelo Godot 4 (importação direta):
  .glb / .gltf  -> modelos 3D (melhor formato)
  .fbx          -> modelos 3D (importa, mas .glb é preferível)
  .tscn / .scn  -> cenas Godot (mapas prontos!)
  .png / .jpg   -> texturas
  .ogg / .wav   -> áudio
  .gd           -> scripts GDScript
  .unitypackage / .prefab / .unity -> Unity: NÃO importa direto no Godot.
      Nestes casos o script avisa e extrai o que for aproveitável
      (modelos .fbx/.obj e texturas dentro do pacote).

Desenvolvedor: FillDrez
"""
import os
import sys
import zipfile
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "godot" / "assets"

CATEGORIES = {
    "maps": {".tscn", ".scn", ".glb", ".gltf", ".fbx", ".obj", ".blend"},
    "accessories": {".glb", ".gltf", ".fbx", ".obj", ".tscn", ".scn"},
    "rig": {".glb", ".gltf", ".fbx", ".obj", ".tscn", ".scn", ".gd", ".tres", ".res"},
    "textures": {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tga", ".exr", ".hdr"},
    "audio": {".ogg", ".wav", ".mp3"},
}

# Palavras-chave para adivinhar a categoria pelo nome do zip/pasta
HINTS = [
    ("map", "maps"), ("cidade", "maps"), ("city", "maps"), ("canion", "maps"),
    ("canyon", "maps"), ("praia", "maps"), ("beach", "maps"), ("level", "maps"),
    ("cenario", "maps"), ("cenário", "maps"),
    ("acessorio", "accessories"), ("acessório", "accessories"), ("item", "accessories"),
    ("hat", "accessories"), ("chapeu", "accessories"), ("chapéu", "accessories"),
    ("rig", "rig"), ("ik", "rig"), ("gorilla", "rig"), ("tag", "rig"),
]


def guess_category(zip_name: str, filename: str) -> str:
    name = (zip_name + "/" + filename).lower()
    ext = Path(filename).suffix.lower()
    # Extensão manda primeiro para texturas/áudio (evita textura ir para "rig")
    if ext in CATEGORIES["textures"]:
        return "textures"
    if ext in CATEGORIES["audio"]:
        return "audio"
    for hint, cat in HINTS:
        if hint in name:
            return cat
    return "maps"


def extract_zip(zip_path: Path, dest: Path) -> list:
    dest.mkdir(parents=True, exist_ok=True)
    extracted = []
    with zipfile.ZipFile(zip_path) as z:
        for info in z.infolist():
            if info.is_dir():
                continue
            # Segurança: ignora caminhos absolutos / ".."
            name = info.filename.replace("\\", "/")
            if name.startswith("/") or ".." in name.split("/"):
                print(f"  [ignorado] caminho suspeito: {name}")
                continue
            target = dest / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with z.open(info) as src, open(target, "wb") as out:
                shutil.copyfileobj(src, out)
            extracted.append(target)
    return extracted


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    src_dir = Path(sys.argv[1])
    if not src_dir.is_dir():
        print(f"ERRO: pasta não encontrada: {src_dir}")
        return 1

    zips = sorted(src_dir.glob("*.zip"))
    if not zips:
        print(f"Nenhum .zip encontrado em {src_dir}")
        return 1

    report = ["# Relatório de importação — Gorilla Groove\n"]
    report.append(f"Origem: `{src_dir}`\n")
    total = 0

    for zip_path in zips:
        print(f"\n📦 {zip_path.name}")
        tmp = ROOT / "tools" / "_extracted" / zip_path.stem
        if tmp.exists():
            shutil.rmtree(tmp)
        files = extract_zip(zip_path, tmp)
        print(f"   {len(files)} arquivos extraídos")
        report.append(f"## {zip_path.name}\n")
        report.append(f"- {len(files)} arquivos extraídos\n")

        for f in files:
            rel = f.relative_to(tmp)
            cat = guess_category(zip_path.stem, f.name)
            dest_dir = ASSETS / cat
            dest_dir.mkdir(parents=True, exist_ok=True)
            dest = dest_dir / f.name
            # Evita sobrescrever: adiciona sufixo se já existir
            n = 1
            while dest.exists():
                dest = dest_dir / f"{f.stem}_{n}{f.suffix}"
                n += 1
            shutil.copy2(f, dest)
            total += 1
            print(f"   → {cat}/{dest.name}")
            report.append(f"- `{rel}` → `assets/{cat}/{dest.name}`")

            # Avisos de formatos que o Godot não importa direto
            if f.suffix.lower() in {".unitypackage", ".prefab", ".unity", ".mat", ".asset"}:
                print(f"   ⚠️  Formato Unity ({f.suffix}): o Godot não importa direto.")
                print(f"      Abra o projeto Unity original, exporte os modelos como .glb/.fbx")
                print(f"      e rode este script de novo com os arquivos exportados.")
                report.append(f"  - ⚠️ `{f.name}` é formato Unity — exporte como .glb/.fbx no Unity.")

    # Limpa temporários
    extracted_dir = ROOT / "tools" / "_extracted"
    if extracted_dir.exists():
        shutil.rmtree(extracted_dir)

    report_path = ROOT / "tools" / "import_report.md"
    report_path.write_text("\n".join(report), encoding="utf-8")
    print(f"\n✅ {total} arquivos importados para godot/assets/")
    print(f"📄 Relatório: {report_path}")
    print("\nPróximo passo: abra o projeto no Godot 4 — os modelos/texturas")
    print("serão importados automaticamente. Depois, no map_builder.gd,")
    print("troque build() procedural pelo load() das cenas importadas")
    print("(veja godot/assets/maps/README.md).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
