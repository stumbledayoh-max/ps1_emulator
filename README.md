# PS5 System UI — PSP Homebrew (`PS5_Dashboard_PSP.iso` + `EBOOT.PBP`)

Homebrew nativo para **Sony PlayStation Portable (PSP / PPSSPP)** inspirado na **interface do PlayStation 5** em resolução nativa widescreen `480×272`, acompanhado de um simulador web interativo.

---

## Download Direto da ISO

- **ISO na raiz do repositório:** [`PS5_Dashboard_PSP.iso`](./PS5_Dashboard_PSP.iso) (motor nativo MIPS `PSPSDK` `libpspgu` + `intraFont` em modo usuário — zero dependências de PRX/CFW) — pronta para abrir direto no **PPSSPP** (PC, Android ou iOS) ou copiar para `ms0:/ISO/` no PSP desbloqueado.
- **Pacote Homebrew (`EBOOT.PBP`):** [`web/downloads/PS5_Dashboard_PSP_Homebrew.zip`](./web/downloads/PS5_Dashboard_PSP_Homebrew.zip) (`1.1 MB`) — extraia em `ms0:/PSP/GAME/PS5_Dashboard/`.

---

## O que inclui a simulação

- **Tela de Boot Oficial:** Círculo duplo concêntrico com a logo oficial da família PlayStation (*"Pressione o botão PS no seu controle."*) sobre fundo escuro com luz dourada e partículas bokeh flutuantes.
- **Seleção de Perfil do Sistema:** Login circular (*Adicionar usuário* / *Usuário 1*).
- **Sistema Limpo de Fábrica (Sem Jogos):**
  - **Aba Jogos:** *PlayStation Store*, *Boas-vindas ao PS5*, *PlayStation Plus*, *PS Remote Play*, *Galeria de Mídia* (`0 capturas`) e *Biblioteca de Jogos* (`0 jogos instalados · 667,2 GB livres`).
  - **Aba Mídia:** *TV e Vídeo*, *Música do Sistema*, *Galeria de Mídia* e *Todos os Aplicativos*.
- **Control Center do Botão PS (`SELECT` / `START`):** Cartões de Armazenamento SSD, Notificações do Sistema e Bateria do DualSense + dock inferior completa e **Modo de Repouso** com luz âmbar respirando.
- **Configurações do Sistema (`△` ou engrenagem):** Rede, Usuários e Contas, Sistema (clock real `333 MHz / 222 MHz` no PSP e idioma PT-BR / EN), Armazenamento SSD, Som (Tempest 3D), Tela e Vídeo e Acessórios.

> **Limitações:** isto é uma simulação visual, não o software oficial do PS5. Números de armazenamento, rede, troféus e controle são ilustrativos; ela não acessa a PSN nem executa jogos ou serviços do PS5. Os menus não alteram as configurações de um PS5.

## Regerar os arquivos

Execute `python3 tools/generate_assets.py` e `python3 tools/embed_assets.py` (Pillow necessário), compile `psp_native` com PSPSDK, intraFont e suas bibliotecas, e execute `python3 tools/build_psp.py` (pycdlib necessário). O Makefile espera o SDK em `/tmp/pspdev`.

A fonte Inter em `tools/fonts/` é distribuída sob a SIL Open Font License (veja `OFL.txt`). As fontes PGF Latin foram obtidas dos assets do projeto PPSSPP; PlayStation e PS5 são marcas de seus respectivos proprietários. Este projeto não é afiliado à Sony.

---

## Controles no PSP / PPSSPP

| Ação | Botão no PSP |
| :--- | :--- |
| Navegar | **D-Pad / Analógico** |
| Confirmar / Abrir | **✕ (Xis)** |
| Voltar / Fechar | **○ (Bolinha)** |
| Botão PS (**Control Center**) | **SELECT** ou **START** |
| Alternar abas **Jogos / Mídia** | **L / R** |
| Abrir **Configurações** | **△ (Triângulo)** |
| Abrir **Opções (`...`)** | **□ (Quadrado)** |
