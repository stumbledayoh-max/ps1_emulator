# 🦍 Gorilla Groove

Jogo de gorila estilo **Gorilla Tag** para **Godot 4** + **versão HTML jogável no navegador**.
Você controla os **2 braços com 2 analógicos** e se move **empurrando o chão com as mãos**.

**Desenvolvedor: FillDrez** • v1.0

![Ícone do jogo](icon.png)

---

## ✨ O que tem no jogo

| Recurso | Detalhes |
|---|---|
| 🕹️ **2 analógicos** | Analógico esquerdo = mão esquerda, direito = mão direita (toque, mouse ou teclado) |
| 🦍 **Locomoção de gorila** | Empurre a mão contra o chão → o corpo é lançado (igual ao Gorilla Tag) |
| 🤖 **Rig IK próprio** | Braços com IK analítico de 2 ossos (ombro → cotovelo → mão), 100% em código |
| 🎨 **Personalização** | Nome + cor do gorila (8 cores). Acessórios: **em breve** (v1 = nome + cor) |
| 🪪 **Sistema de ID** | ID único `GG-XXXXXX` salvo no aparelho, com botão de copiar e gerar novo |
| 🌐 **Online 10 jogadores** | Salas com até **10 jogadores** (Godot: ENet real • Web: bots simulados) |
| 🗺️ **3 mapas** | 🏙️ Cidade, 🏜️ Cânion e 🏖️ Praia — recriados em código |
| 🎩 **Acessórios** | Chapéus (festa, boné, coroa do Rei) + props — ver `accessories.gd` |
| 🍌 **Coleta de bananas** | Salvas no perfil junto com o total de partidas |
| 📱 **Mobile + PC** | Funciona com toque, mouse e teclado (WASD + setas) |

---

## 📁 Estrutura

```
GorillaGroove/
├── icon.png / icon-256.png      ← ícone do jogo
├── godot/                       ← CÓDIGO-FONTE Godot 4
│   ├── project.godot
│   ├── export_presets.cfg       ← preset Web (HTML) + Windows já configurado
│   ├── icon.svg
│   ├── scenes/                  ← Main.tscn (menu), Game.tscn, Player.tscn
│   └── scripts/
│       ├── save_manager.gd      ← ID, nome, cor, bananas (Autoload)
│       ├── main.gd              ← menu bonito + personalização + salas
│       ├── game.gd              ← mundo, HUD com 2 analógicos, bots
│       ├── player.gd            ← LOCOMOÇÃO DE GORILA (push-off com as mãos)
│       ├── gorilla_body.gd      ← corpo do gorila + IK de 2 ossos
│       ├── virtual_joystick.gd  ← analógico virtual (toque/mouse)
│       ├── network_manager.gd   ← online ENet, 10 jogadores por sala
│       ├── map_builder.gd       ← Cidade / Cânion / Praia
│       └── accessories.gd       ← chapéus e props
├── web/                         ← VERSÃO HTML (jogue no navegador)
│   ├── index.html
│   ├── style.css
│   ├── game.js                  ← Three.js: mesmo jogo, mesma locomoção
│   └── icon.png
├── docs/capa_original.png       ← capa enviada pelo FillDrez
└── tools/make_icon.py           ← gera os ícones (Python + Pillow)
```

---

## 🎮 Como jogar

- **Analógico ESQUERDO** (canto inferior esquerdo) = mão esquerda
- **Analógico DIREITO** (canto inferior direito) = mão direita
- **Empurre a mão para baixo encostando no chão** → o gorila voa para frente!
- No PC: **WASD** move a mão esquerda, **SETAS** movem a mão direita
- Colete 🍌 bananas e explore os 3 mapas

---

## ▶️ Rodar no Godot (código-fonte)

1. Baixe o **Godot 4.3+** (grátis em https://godotengine.org)
2. Abra o Godot → **Importar** → selecione `godot/project.godot`
3. Aperte **F5** (ou ▶️) — o menu abre direto

> Não precisa de nenhum arquivo externo: gorila, mapas e acessórios são
> gerados em código. É só abrir e jogar.

## 🌐 Exportar a versão HTML (Godot → Web)

1. No Godot: **Projeto → Exportar**
2. Selecione o preset **"Web (HTML5)"** (já vem configurado em `export_presets.cfg`)
3. **Exportar projeto** → gera `index.html` + arquivos na pasta escolhida
4. Sirva a pasta com qualquer servidor estático, ex.:
   ```bash
   cd web-export && python3 -m http.server 8000
   ```
   ou publique no **GitHub Pages / Netlify / Vercel** (arraste a pasta).

> A pasta `web/` deste repositório já é uma **versão HTML pronta e jogável**
> (Three.js) — é só abrir `web/index.html` num servidor estático.

## 🖥️ Exportar para Windows

Preset **"Windows Desktop"** já configurado no `export_presets.cfg`
(Projeto → Exportar → Windows Desktop).

---

## 🌐 Multiplayer online (10 jogadores por sala)

**No Godot (real, via ENet):**
- **Criar sala**: seu aparelho vira o host (porta `7777`, máx. 10 jogadores)
- **Entrar**: digite o IP do host (ex.: `192.168.1.10`)
- Para jogar com amigos na internet, use uma VPN (Radmin VPN / ZeroTier)
  ou um servidor dedicado — sem servidor público, o **Treino Offline** com
  bots funciona sempre.

**Na versão Web:** as salas e os outros jogadores são **simulados com bots**
(entradas ao longo do tempo, lista de jogadores e ping falso), porque o
navegador não consegue abrir portas como o ENet. A lógica de salas
(criar/entrar, limite de 10) é a mesma.

---

## 📦 Sobre os zips do MediaFire (rig, acessórios e itens)

Os links enviados (`gorilla-tag-ik-rig.zip`, `Acessórios.zip`,
`itens edo gorila.zip`) **não puderam ser baixados** neste ambiente
(a rede aqui só permite GitHub/npm/PyPI — o MediaFire fica bloqueado).

Por isso **recriamos tudo em código**, sem depender dos arquivos:
- **Rig IK** → `gorilla_body.gd` (IK de 2 ossos) e `game.js` (versão web)
- **Mapas** → `map_builder.gd` (Cidade, Cânion, Praia)
- **Acessórios/itens** → `accessories.gd` (chapéus + bananas/props)

### Para usar os mapas/modelos ORIGINAIS dos zips

Basta **anexar os 3 arquivos `.zip` aqui no chat** (igual você fez com a
imagem da capa). Assim que chegarem, o importador já está pronto:

```bash
python3 tools/import_maps.py <pasta_com_os_zips>/
```

Ele extrai, classifica (mapas / acessórios / rig / texturas) e copia para
`godot/assets/`. Depois é só renomear as cenas para `mapa_cidade.tscn`,
`mapa_canion.tscn` e `mapa_praia.tscn` — o `map_builder.gd` carrega o mapa
original automaticamente (com fallback para o procedural). Detalhes em
`godot/assets/maps/README.md`.

> ⚠️ Se os zips forem pacotes **Unity** (`.unitypackage`/`.prefab`), o Godot
> não importa direto: abra o projeto Unity original e exporte os modelos
> como `.glb`/`.fbx` antes de rodar o importador.

---

## 🪪 Sistema de ID e nome

- Cada jogador recebe um **ID único** (`GG-XXXXXX`) salvo no aparelho
  (`user://gorilla_groove_save.cfg` no Godot / `localStorage` na web)
- **Nome** com até 12 caracteres + **8 cores** de gorila
- Bananas e partidas também são salvos no perfil

---

## 🛠️ Gerar o ícone de novo

```bash
pip install pillow
python3 tools/make_icon.py
```

---

## 📜 Créditos

**Gorilla Groove** — Desenvolvedor: **FillDrez**
Feito com Godot 4 (GDScript) e Three.js (versão web). 🦍🍌
