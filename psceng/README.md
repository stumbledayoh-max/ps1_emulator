# PsEng — engine 2D/3D para PSP e PS2

PsEng é uma engine de jogos própria, com um editor no estilo Godot (Cena, Sistema
de Arquivos, Inspetor, Saída, viewports 2D e 3D) e um runtime em C que gera
programas para **PSP** (PSPSDK) e **PS2** (PS2SDK + gsKit).

```
psceng/
├── editor/            Editor web (HTML/CSS/JS, sem dependências)
├── cli/psceng.py      Exportador: projeto JSON -> C para PSP / PS2 / host
├── runtime/
│   ├── include/pseng.h        API pública (nós, cenas, plataforma)
│   ├── src/pseng_core.c       Núcleo: transformações, câmera, recorte, z-buffer
│   ├── platform/pse_host.c    Backend PC (teste, grava PPM)
│   ├── platform/pse_psp.c     Backend PSP (VRAM 8888, sceCtrl)
│   ├── platform/pse_ps2.c     Backend PS2 (gsKit, libpad)
│   └── Makefile               Build de teste no PC
├── third_party/lua/           Lua 5.4.7 (MIT), para scripts
├── examples/scripts_demo/     Exemplo com bloquinhos + Lua + C++ juntos
├── examples/platformer/       Exemplo 2D: plataforma com física, sprites e câmera
└── examples/demo/project.json Exemplo 3D (+ HUD 2D)
```

## Status honesto

| Parte | Estado |
|---|---|
| Núcleo do runtime (3D perspectiva, recorte near, sombreamento, z-buffer, HUD 2D) | Compilado e testado no PC; frames renderizados e conferidos visualmente |
| CLI (`init`, `export`, `run`) | Testado: exporta PSP/PS2/host e rejeita projeto inválido |
| Backend PSP / PS2 | Escritos contra as APIs públicas, **ainda não compilados**: os SDKs (PSPSDK, PS2SDK) não estão instalados no ambiente de desenvolvimento |
| Editor web | Sintaxe validada (`node --check`); **não testado em navegador** neste ambiente |
| Sprites 2D com textura e alfa | Testado no PC (frames conferidos) |
| Física 2D AABB (gravidade, colisão, pulo) | Testado no PC: o jogador pousa no chão e nas plataformas |
| Câmera 2D que segue o jogador | Testado no PC |
| TileMap2D (grade de tiles com colisão) | Testado no PC: o pouso é idêntico ao do corpo estático |
| Sprites animados por quadros (atlas) | Implementado; testado no PC com folha de 4 quadros |
| Scripts: bloquinhos, Lua e C++ | Testado no PC (ver seção abaixo) |
| Scripts / Biblioteca de ativos | Ainda não existem (botões mostram aviso) |
| Áudio | Não implementado |
| 3D: modelos, texturas, física | Ainda básico (prioridade depois do 2D) |

## Scripts: bloquinhos, Lua e C++

Três formas de programar o jogo, todas com a mesma API (`pse`):

| Forma | Onde escrever | Como roda |
|---|---|---|
| **Bloquinhos** | Editor → Script → Bloquinhos | Viram Lua automaticamente |
| **Lua** | Editor → Script → Lua | Interpretador Lua 5.4 embutido |
| **C++** | Editor → Script → C++ | Compilado junto com o jogo (`game_logic.cpp`) |

Hooks:
- Bloquinhos: eventos *Ao iniciar* (1º quadro) e *A cada quadro*.
- Lua: `on_ready()` e `on_update(dt)`.
- C++: `extern "C" void pse_cpp_ready(void)` e `extern "C" void pse_cpp_update(float dt)`.

Funções (Lua usa `pse.nome(...)`, C++ usa `pse_nome(...)`):

| Função | Descrição |
|---|---|
| `get_pos(nome)` / `pse_get_pos` | posição mundial (x, y) |
| `set_pos(nome, x, y)` / `pse_set_pos` | define a posição |
| `move(nome, dx, dy)` / `pse_move` | desloca |
| `set_vel(nome, vx, vy)` / `pse_set_vel` | velocidade de corpo dinâmico |
| `grounded(nome)` / `pse_grounded` | corpo dinâmico está no chão |
| `pressed("right")` / `pse_pressed` | botão pressionado neste quadro |
| `print(texto)` / `pse_print` | saída de depuração (PC) |
| `time()` / `pse_time` | segundos de jogo |

Blocos: *definir posição*, *mover em*, *definir velocidade*, *se botão apertado* (com senão), *se no chão* (com senão), *imprimir*. Nomes de nós são validados na exportação.

Testado no PC: os três tipos rodam juntos; o bloquinho reage ao círculo, a Lua move a plataforma B no tempo, o C++ conta quadros, e erros de sintaxe e nomes inexistentes são reportados. No PSP e no PS2 o código gerado passa na checagem de sintaxe, mas não foi compilado com o SDK; o `pse_print` é descartado nessas plataformas por enquanto.

## Prioridade atual: 2D

### Sprites e texturas
- Nó `sprite2d` com `texture` (nome de um asset), `size` (0 = tamanho da textura), `color` (tinta).
- Assets vivem no projeto: `"assets": {"hero": "assets/hero.png"}` (caminho relativo) ou data URL (o editor grava assim).
- PNG de 8 bits (gray, RGB, paleta, gray+alfa, RGBA), sem entrelaçamento. Decodificado pelo CLI com a stdlib.
- Textura é guardada em ARGB 8888 no binário. Para PSP/PS2 isso gasta muita RAM; formatos 16 bits/paleta ficam para depois.

### Física 2D
- `body2d` com `body: "static"` (plataforma, chão) ou `"dynamic"` (gravidade).
- Gravidade 1400 px/s², queda máxima 720 px/s, correr 170 px/s, pulo 480 px/s (só no chão).
- Colisão AABB, resolvida em X e depois em Y. Corpo dinâmico contra corpo dinâmico ainda não colide.
- Filhos (sprites) seguem o corpo. O pai do corpo precisa ser sem rotação.
- A física roda só no runtime (`Depurar → Compilar e rodar`). A prévia do editor move os nós mas não simula física.

### TileMap2D
- Nó `tilemap2d` com `texture` (atlas), `tile` (tamanho em px) e `map`.
- `map` é uma lista de linhas de mesmo tamanho: `.` ou espaço = vazio; `0`-`9` e `A`-`Z` = tile 0 a 35 do atlas (lido da esquerda para a direita, de cima para baixo).
- Toda célula não vazia é sólida para a física. Canto superior esquerdo do mapa = posição do nó. O mapa não rotaciona nem escala.

### Sprites animados
- `frames` = quadros lado a lado no atlas; `fps` = velocidade (0 = quadro 0 fixo).
- A animação é por tempo de jogo. Ainda não há um editor de animação nem máquina de estados.

### Câmera 2D
- `camera2d` com "Segue jogador" ligado acompanha o primeiro nó controlável.

## Usando o editor

### Link público (GitHub Actions + Cloudflare Tunnel, grátis)

O workflow `.github/workflows/psceng-tunnel.yml` sobe o editor e abre um túnel rápido da Cloudflare (`trycloudflare.com`), sem conta e sem custo.

1. No GitHub: **Actions → PsEng — túnel Cloudflare → Run workflow**.
2. Escolha por quantos minutos manter no ar (1 a 300).
3. Abra o link que aparece no resumo da execução (**Summary**).

Limites: o link muda a cada execução, não tem senha (quem tiver o link acessa o editor) e não é garantido para uso em produção. O túnel rápido é indicado para testes e demonstrações.

Iniciar uma nova execução substitui a anterior (`concurrency`).

Para usar localmente sem o workflow: `python3 -m http.server 8080` dentro de `psceng/editor` e abra `http://localhost:8080`.

Abra `editor/index.html` em um navegador (ou sirva a pasta com `python3 -m http.server`).
O projeto é salvo automaticamente no navegador. Use **Projeto → Exportar projeto**
para gerar o `.json`.

- **Cena**: adicionar nó (escolha o tipo na lista e clique em `+ Nó`), excluir (`Del`), duplicar, nova cena.
- **Inspetor**: nome, tipo, pai, posição, rotação (graus), escala, tamanho/cor, forma, FOV, "Controlável".
- **Visão 2D**: arraste retângulos para mover; botão direito arrasta a visão; roda do mouse dá zoom.
- **Visão 3D**: arraste para girar; roda do mouse dá zoom.
- **▶ (Depurar → Executar prévia)**: move os nós marcados como *Controlável* com setas/WASD.

Tipos de nó: `node`, `rect2d` (overlay 2D), `camera2d`, `mesh3d` (cubo/plano), `camera3d`.

## Usando o CLI

```bash
# criar projeto
python3 cli/psceng.py init meu_jogo --name "Meu Jogo"

# gerar código para PSP (precisa do PSPSDK) ou PS2 (precisa do PS2SDK + gsKit)
python3 cli/psceng.py export meu_jogo/project.json --target psp -o build/psp
cd build/psp && make            # gera EBOOT.PBP

python3 cli/psceng.py export meu_jogo/project.json --target ps2 -o build/ps2
cd build/ps2 && make            # gera .elf

# testar no PC (gera frames PPM)
python3 cli/psceng.py run meu_jogo/project.json --frames 180 --out frames

# plataforma 2D de exemplo no PC
python3 cli/psceng.py run examples/platformer/project.json --frames 180 --out frames
```

Resoluções: PSP e host 480×272; PS2 640×448.

## Regras do runtime

- Pai sempre antes do filho na lista (o CLI reordena a partir dos `id`s).
- 3D: câmera ativa = primeira `camera3d`; objetos 3D recortados contra o plano near.
- 2D: os retângulos são desenhados por cima do 3D, na ordem da lista; sem teste de profundidade.
- Sombreamento: luz direcional fixa + ambiente, uma cor por face.
- Tudo é software: o PSP e o PS2 fazem o rasterizador na CPU e copiam o quadro para o vídeo.
  Isso é simples e portável, mas limita a quantidade de geometria por quadro.

## Próximos passos

1. Instalar PSPSDK e PS2SDK e validar `make` nos dois alvos, depois testar em PPSSPP e PCSX2.
2. Física dinâmica contra dinâmica; máquina de animação (estados e transições).
2b. Scripts: depuração (breakpoints/passo a passo), log no PSP/PS2 e prévia do editor rodando os scripts.
2c. Cenas instanciáveis (uma cena dentro de outra) e sinais entre nós.
3. Textura em formato compacto para PSP/PS2, e áudio.
4. Depois do 2D: 3D (modelos, texturas, física).

## Testes e compilação no GitHub

O workflow `.github/workflows/psceng-build.yml` roda a cada push que mexe em `psceng/`:

- **host**: compila o runtime (`make`), roda o projeto com blocos, Lua e C++, testa a prévia
  (▶) do editor com física (`tests/editor_play_test.js`), checa `app.js` e exporta PSP/PS2.
  O código C/C++ gerado passa por `gcc -fsyntax-only` e `g++ -fsyntax-only`.
- **psp-build** (`pspdev/pspdev`) e **ps2-build** (`ps2dev/ps2dev`): rodam o `make` do código
  exportado com os SDKs oficiais e publicam `EBOOT.PBP` / `.elf` como artefatos.

Rodar os testes localmente:

```sh
cd psceng/tests && npm ci && npm test
```
