# 🗺️ Mapas originais do Gorilla Groove

Esta pasta recebe os mapas dos zips enviados pelo FillDrez:

- `gorilla-tag-ik-rig.zip`
- `Acessórios.zip`
- `itens edo gorila.zip`

## Como importar (quando os zips chegarem)

1. Coloque os 3 `.zip` numa pasta, ex.: `~/Downloads/gorilla_zips/`
2. Rode o importador:
   ```bash
   python3 tools/import_maps.py ~/Downloads/gorilla_zips/
   ```
3. Abra o projeto no Godot 4 — ele importa os modelos/texturas sozinho
4. No `scripts/map_builder.gd`, a função `build()` já tenta carregar
   `res://assets/maps/mapa_cidade.tscn` (etc.) antes de usar o mapa
   procedural. Basta renomear as cenas importadas para:
   - `mapa_cidade.tscn`
   - `mapa_canion.tscn`
   - `mapa_praia.tscn`

## Formatos

| Formato | Funciona no Godot? |
|---|---|
| `.tscn` / `.scn` (cena Godot) | ✅ direto |
| `.glb` / `.gltf` | ✅ direto (recomendado) |
| `.fbx` / `.obj` | ✅ direto |
| `.unitypackage` / `.prefab` (Unity) | ❌ precisa exportar como `.glb`/`.fbx` no Unity antes |

> Enquanto os zips originais não chegam, o jogo usa os mapas
> **procedurais** (Cidade, Cânion, Praia) gerados em `map_builder.gd` —
> o jogo funciona completo sem os arquivos externos.
