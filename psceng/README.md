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
└── examples/demo/project.json Projeto de exemplo (2D + 3D)
```

## Status honesto

| Parte | Estado |
|---|---|
| Núcleo do runtime (3D perspectiva, recorte near, sombreamento, z-buffer, HUD 2D) | Compilado e testado no PC; frames renderizados e conferidos visualmente |
| CLI (`init`, `export`, `run`) | Testado: exporta PSP/PS2/host e rejeita projeto inválido |
| Backend PSP / PS2 | Escritos contra as APIs públicas, **ainda não compilados**: os SDKs (PSPSDK, PS2SDK) não estão instalados no ambiente de desenvolvimento |
| Editor web | Sintaxe validada (`node --check`); **não testado em navegador** neste ambiente |
| Scripts / Biblioteca de ativos | Ainda não existem (botões mostram aviso) |
| Texturas / áudio / física | Não implementados nesta versão |

## Usando o editor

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
2. Trocar a cópia de quadro do PS2 por envio de pixels sobre a mesma alocação de VRAM (há um TODO no código).
3. Texturas, áudio (PSP/PS2) e scripts de jogo.
