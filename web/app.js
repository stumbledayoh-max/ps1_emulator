// ============================================================================
// PlayStation 5 Original System UI — PSP Edition (Clean Out-of-the-Box UI)
// Zero third-party games installed — pure stock PS5 System UI experience!
// ============================================================================

const SYSTEM_HOME_ITEMS = [
  {
    id: "store",
    title: "PlayStation Store",
    kicker: "PLAYSTATION NETWORK",
    logoMain: "PlayStation Store",
    tagline: "Explore o catálogo digital, complementos e recursos oficiais para o seu console PS5.",
    cta: "Abrir",
    bg: "assets/bg_store.png",
    icon: "assets/sys_store.png",
    modal: "STORE",
    widget: { tag: "PlayStation Network", main: "Conectado", sub: "Carteira: R$ 0,00" }
  },
  {
    id: "explore",
    title: "Boas-vindas",
    kicker: "PLAYSTATION 5 SYSTEM SOFTWARE",
    logoMain: "Boas-vindas ao PS5",
    tagline: "Seu espaço central do sistema com status do armazenamento SSD, bateria do controle e rede.",
    cta: "Personalizar",
    bg: "assets/bg_home.png",
    icon: "assets/sys_explore.png",
    modal: "EXPLORE",
    widget: { tag: "Armazenamento SSD", main: "667,2 GB livres", sub: "Nenhum jogo instalado" }
  },
  {
    id: "plus",
    title: "PlayStation Plus",
    kicker: "SERVIÇOS DO SISTEMA",
    logoMain: "PlayStation Plus",
    tagline: "Multijogador online, 100 GB de armazenamento em nuvem e recursos exclusivos.",
    cta: "Ver Planos",
    bg: "assets/bg_plus.png",
    icon: "assets/sys_plus.png",
    modal: "PLUS",
    widget: { tag: "Armazenamento em Nuvem", main: "100,0 GB livres", sub: "Sincronização pronta" }
  },
  {
    id: "remote",
    title: "Remote Play",
    kicker: "CONECTIVIDADE DO SISTEMA",
    logoMain: "PS Remote Play",
    tagline: "Transmita e controle a tela do seu sistema PS5 remotamente na sua rede.",
    cta: "Vincular Dispositivo",
    bg: "assets/bg_home.png",
    icon: "assets/sys_remote.png",
    modal: "REMOTE",
    widget: { tag: "Uso Remoto", main: "Pronto para Parear", sub: "Rede Wi-Fi 5 GHz ativa" }
  },
  {
    id: "gallery",
    title: "Galeria de Mídia",
    kicker: "CAPTURAS DO CONSOLE",
    logoMain: "Galeria de Mídia",
    tagline: "Visualize capturas de tela e videoclipes gravados com o botão Criar do DualSense.",
    cta: "Abrir Galeria",
    bg: "assets/bg_media.png",
    icon: "assets/sys_gallery.png",
    modal: "GALLERY",
    widget: { tag: "Capturas Salvas", main: "0 Itens", sub: "Galeria limpa" }
  },
  {
    id: "library",
    title: "Biblioteca de Jogos",
    kicker: "COLEÇÃO DO SISTEMA",
    logoMain: "Biblioteca de Jogos",
    tagline: "Nenhum jogo instalado no console. Seus utilitários nativos do sistema aparecem aqui.",
    cta: "Abrir Biblioteca",
    bg: "assets/bg_home.png",
    icon: "assets/sys_library.png",
    modal: "LIBRARY",
    widget: { tag: "Instalados no Console", main: "0 Jogos", sub: "667,2 GB livres (100%)" }
  }
];

SYSTEM_HOME_ITEMS.sort((a, b) => ["plus", "store", "explore", "gallery", "remote", "library"].indexOf(a.id) - ["plus", "store", "explore", "gallery", "remote", "library"].indexOf(b.id));

const SYSTEM_MEDIA_ITEMS = [
  {
    id: "tv",
    title: "TV e Vídeo",
    kicker: "CENTRAL DE MÍDIA PS5",
    logoMain: "TV e Vídeo",
    tagline: "Gerencie recursos de reprodução de vídeo 4K HDR e leitor de discos Blu-ray.",
    cta: "Configurar",
    bg: "assets/bg_media.png",
    icon: "assets/sys_tv.png",
    modal: "MEDIA_INFO",
    widget: { tag: "Saída de Vídeo", main: "2160p HDR10", sub: "Nenhum disco inserido" }
  },
  {
    id: "music",
    title: "Música",
    kicker: "ÁUDIO DO SISTEMA",
    logoMain: "Música do Sistema",
    tagline: "Reproduza faixas de unidades USB ou gerencie o áudio em segundo plano no Control Center.",
    cta: "Abrir Reprodutor",
    bg: "assets/bg_media.png",
    icon: "assets/sys_music.png",
    modal: "MEDIA_INFO",
    widget: { tag: "Tempest 3D AudioTech", main: "Ativado", sub: "Nenhuma unidade USB" }
  },
  {
    id: "captures",
    title: "Galeria de Mídia",
    kicker: "BOTÃO CRIAR",
    logoMain: "Galeria de Mídia",
    tagline: "Suas capturas de tela e gravações do sistema PS5 organizadas por data.",
    cta: "Abrir",
    bg: "assets/bg_media.png",
    icon: "assets/sys_gallery.png",
    modal: "GALLERY",
    widget: { tag: "Armazenamento", main: "0,0 MB usados", sub: "Álbum vazio" }
  },
  {
    id: "allapps",
    title: "Todos os Aplicativos",
    kicker: "BIBLIOTECA DE MÍDIA",
    logoMain: "Todos os Aplicativos",
    tagline: "Gerencie todos os utilitários nativos de mídia do sistema PlayStation 5.",
    cta: "Ver Utilitários",
    bg: "assets/bg_media.png",
    icon: "assets/sys_apps.png",
    modal: "MEDIA_INFO",
    widget: { tag: "Sistema Limpo", main: "Padrão de Fábrica", sub: "Sem apps externos" }
  }
];

const CC_ITEMS = [
  { id: "home",    icon: "⌂",  label: "Início — Tela inicial do PS5" },
  { id: "switch",  icon: "❐",  label: "Alternador — Nenhum aplicativo recente em segundo plano" },
  { id: "notif",   icon: "🔔", label: "Notificações — Software do sistema atualizado" },
  { id: "friends", icon: "👥", label: "Game Base — Amigos e grupos da PlayStation Network" },
  { id: "music",   icon: "♫",  label: "Música — Som ambiente original do sistema" },
  { id: "sound",   icon: "🔊", label: "Som — Volume da Interface e Áudio 3D Tempest" },
  { id: "mic",     icon: "🎙", label: "Microfone — Controle Sem Fio DualSense" },
  { id: "acc",     icon: "🎮", label: "Acessórios — DualSense Wireless (100%)" },
  { id: "profile", icon: "●",  label: "Perfil — Usuário 1 (Online)" },
  { id: "power",   icon: "⏻",  label: "Energia — Modo de Repouso ou Reiniciar" }
];

const SETTINGS_MENU = [
  {
    cat: "Rede",
    sub: "Status da conexão, configurar conexão à Internet e teste de rede",
    rows: [
      { k: "Conexão à Internet", v: "Ativada", toggle: ["Ativada", "Desativada"] },
      { k: "Status da PlayStation Network", v: "Sessão Iniciada" },
      { k: "Tipo de Conexão", v: "Wi-Fi 6 (5 GHz)" },
      { k: "Tipo de NAT", v: "Tipo 2" }
    ]
  },
  {
    cat: "Usuários e Contas",
    sub: "Conta PSN, perfil, privacidade e opções de login",
    rows: [
      { k: "Usuário Atual", v: "Usuário 1 (Principal)" },
      { k: "Login Automático no PS5", v: "Desativado", toggle: ["Desativado", "Ativado"] },
      { k: "Status Online", v: "Aparecer Online", toggle: ["Aparecer Online", "Ocupado", "Aparecer Offline"] }
    ]
  },
  {
    cat: "Sistema",
    sub: "Software do sistema PS5, clock do PSP, idioma e energia",
    rows: [
      { k: "Software do Sistema PS5", v: "26.02-10.40.00" },
      { k: "Clock do Processador PSP", v: "333 MHz (Máximo)", toggle: ["333 MHz (Máximo)", "222 MHz (Padrão)"] },
      { k: "Idioma da Interface", v: "Português (Brasil)", action: "lang" },
      { k: "HDMI Device Link", v: "Ativado", toggle: ["Ativado", "Desativado"] }
    ]
  },
  {
    cat: "Armazenamento",
    sub: "Armazenamento do console SSD M.2 Ultra-High Speed (sem jogos instalados)",
    rows: [
      { k: "Capacidade Utilizável (SSD)", v: "667,2 GB" },
      { k: "Jogos e Aplicativos", v: "0,0 MB (Sem jogos)" },
      { k: "Galeria de Mídia", v: "0,0 MB" },
      { k: "Espaço Livre Disponível", v: "667,2 GB (100%)" }
    ]
  },
  {
    cat: "Som",
    sub: "Saída de áudio, volume dos efeitos da interface e Tempest 3D",
    rows: [
      { k: "Efeitos Sonoros da Interface", v: "Ativado", action: "sfx" },
      { k: "Volume da Interface", v: "85%", action: "vol" },
      { k: "Áudio 3D (Tempest Engine)", v: "Ativado", toggle: ["Ativado", "Desativado"] }
    ]
  },
  {
    cat: "Tela e Vídeo",
    sub: "Resolução, HDR, VRR, 120 Hz e partículas douradas do sistema",
    rows: [
      { k: "Resolução de Saída", v: "Automática (Widescreen)" },
      { k: "Partículas de Luz do Sistema", v: "Ativado", action: "particles" },
      { k: "HDR (Alcance Dinâmico Alto)", v: "Sempre Ativado", toggle: ["Sempre Ativado", "Automático"] }
    ]
  },
  {
    cat: "Acessórios",
    sub: "Controle Sem Fio DualSense, resposta tátil e gatilhos adaptáveis",
    rows: [
      { k: "Intensidade da Vibração", v: "Forte (Padrão)", toggle: ["Forte (Padrão)", "Média", "Desativada"] },
      { k: "Intensidade do Efeito de Gatilho", v: "Forte (Padrão)", toggle: ["Forte (Padrão)", "Fraca"] },
      { k: "Controle Conectado", v: "DualSense Sem Fio (100%)" }
    ]
  }
];

// ============================================================================
// STATE & AUDIO
// ============================================================================
const state = {
  view: "BOOT", // BOOT | LOGIN | HOME | SETTINGS | REST
  tab: "games", // games | media
  focus: "CAROUSEL", // TOPBAR | CAROUSEL | ACTION | WIDGET
  topIdx: 1,
  gameIdx: 2, // Starts on "Boas-vindas" (clean PS5 system hub!)
  mediaIdx: 0,
  actionIdx: 0,
  ccOpen: false,
  ccIdx: 0,
  powerPopup: false,
  setCatIdx: 2, // Sistema
  setRowIdx: 0,
  setInRows: false,
  modal: null,
  sfxOn: true,
  volume: 0.85,
  particlesOn: true,
  micMuted: false,
  langPT: true,
  activeBgSlot: "A",
  currentBgUrl: ""
};

const sounds = {
  nav: new Audio("assets/nav.wav"),
  confirm: new Audio("assets/confirm.wav"),
  back: new Audio("assets/back.wav"),
  boot: new Audio("assets/boot.wav")
};

function playSound(name) {
  if (!state.sfxOn || !sounds[name]) return;
  try {
    const s = sounds[name].cloneNode();
    s.volume = Math.min(1, Math.max(0, state.volume));
    s.play().catch(() => {});
  } catch (_) {}
}

let toastTimeout = null;
function showToast(msg) {
  const el = document.getElementById("ps5Toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => el.classList.add("hidden"), 2600);
}

function setBackground(url) {
  if (state.currentBgUrl === url) return;
  state.currentBgUrl = url;
  const layerA = document.getElementById("bgLayerA");
  const layerB = document.getElementById("bgLayerB");
  if (state.activeBgSlot === "A") {
    layerB.style.backgroundImage = `url("${url}")`;
    layerB.style.opacity = "1";
    layerA.style.opacity = "0";
    state.activeBgSlot = "B";
  } else {
    layerA.style.backgroundImage = `url("${url}")`;
    layerA.style.opacity = "1";
    layerB.style.opacity = "0";
    state.activeBgSlot = "A";
  }
}

function getCurrentList() {
  return state.tab === "games" ? SYSTEM_HOME_ITEMS : SYSTEM_MEDIA_ITEMS;
}

function getCurrentIndex() {
  return state.tab === "games" ? state.gameIdx : state.mediaIdx;
}

function setCurrentIndex(idx) {
  if (state.tab === "games") state.gameIdx = idx;
  else state.mediaIdx = idx;
}

// ============================================================================
// RENDERERS
// ============================================================================
function renderAll() {
  const map = {
    BOOT: "viewBoot",
    LOGIN: "viewLogin",
    HOME: "viewHome",
    SETTINGS: "viewSettings",
    REST: "viewRest"
  };
  Object.entries(map).forEach(([k, id]) => {
    document.getElementById(id).classList.toggle("active", state.view === k);
  });

  if (state.view === "BOOT" || state.view === "LOGIN") {
    setBackground("assets/bg_boot.png");
    document.getElementById("bootPromptText").textContent = state.langPT
      ? "Pressione o botão PS no seu controle."
      : "Press the PS button on your controller.";
    document.getElementById("loginTitle").textContent = state.langPT
      ? "Bem-vindo de volta ao PlayStation"
      : "Welcome Back to PlayStation";
    document.getElementById("loginSub").textContent = state.langPT
      ? "Quem está usando este controle?"
      : "Who is using this controller?";
    return;
  }

  if (state.view === "REST") return;

  if (state.view === "SETTINGS") {
    setBackground("assets/bg_settings.png");
    renderSettings();
    return;
  }

  // HOME VIEW (Clean Stock PS5 System UI)
  const list = getCurrentList();
  const idx = getCurrentIndex();
  const item = list[idx];
  setBackground(item.bg);

  const tabGames = document.getElementById("tabGames");
  const tabMedia = document.getElementById("tabMedia");
  tabGames.textContent = state.langPT ? "Jogos" : "Games";
  tabMedia.textContent = state.langPT ? "Mídia" : "Media";
  tabGames.classList.toggle("active", state.tab === "games");
  tabMedia.classList.toggle("active", state.tab === "media");

  const topBtns = [
    document.getElementById("topBtnSearch"),
    document.getElementById("topBtnSettings"),
    document.getElementById("topBtnProfile")
  ];
  topBtns.forEach((b, i) => {
    b.classList.toggle("focused", state.focus === "TOPBAR" && state.topIdx === i && !state.ccOpen);
  });

  // Carousel of native PS5 system tiles only
  const carouselEl = document.getElementById("ps5Carousel");
  carouselEl.innerHTML = "";
  list.forEach((it, i) => {
    const div = document.createElement("div");
    div.className = "tile-item" + (i === idx ? " selected" : "");
    div.innerHTML = `<img src="${it.icon}" alt="${it.title}" />`;
    div.addEventListener("click", () => {
      playSound("nav");
      setCurrentIndex(i);
      state.focus = "CAROUSEL";
      renderAll();
    });
    div.addEventListener("dblclick", () => openItemModal(it.modal));
    carouselEl.appendChild(div);
  });

  const shift = idx > 3 ? (idx - 3) * 64 : 0;
  carouselEl.style.transform = `translateX(-${shift}px)`;

  document.getElementById("selectedInlineTitle").innerHTML = `<span>${item.title}</span>`;
  document.getElementById("heroKicker").textContent = item.kicker;
  document.getElementById("heroLogoMain").textContent = item.logoMain;
  document.getElementById("heroTagline").textContent = item.tagline;

  const welcome = item.id === "explore";
  document.getElementById("heroLeft").style.display = welcome ? "none" : "";
  document.getElementById("systemInfoCard").style.display = welcome ? "none" : "";
  document.getElementById("welcomeHub").classList.toggle("hidden", !welcome);

  // Actions
  const actionsEl = document.getElementById("heroActions");
  actionsEl.innerHTML = "";

  const ctaBtn = document.createElement("button");
  ctaBtn.className = "ps5-cta-pill" + (state.focus === "ACTION" && state.actionIdx === 0 && !state.ccOpen ? " focused" : "");
  ctaBtn.textContent = item.cta;
  ctaBtn.onclick = () => openItemModal(item.modal);
  actionsEl.appendChild(ctaBtn);

  const dotsBtn = document.createElement("button");
  dotsBtn.className = "ps5-dots-btn" + (state.focus === "ACTION" && state.actionIdx === 1 && !state.ccOpen ? " focused" : "");
  dotsBtn.textContent = "•••";
  dotsBtn.onclick = () => openItemModal("OPTIONS");
  actionsEl.appendChild(dotsBtn);

  // Right System Status Card
  const sysCard = document.getElementById("systemInfoCard");
  sysCard.classList.toggle("focused", state.focus === "WIDGET" && !state.ccOpen);
  sysCard.innerHTML = `
    <div class="trophy-stat">
      <span>${item.widget.tag}</span>
      <strong>${item.widget.main}</strong>
      <span>${item.widget.sub}</span>
    </div>
  `;
  sysCard.onclick = () => {
    playSound("confirm");
    state.setInRows = false;
    state.view = "SETTINGS";
    state.setCatIdx = 3; // Armazenamento
    renderAll();
  };

  renderControlCenter();
  renderModal();
}

function renderControlCenter() {
  const overlay = document.getElementById("ccOverlay");
  overlay.classList.toggle("hidden", !state.ccOpen);
  if (!state.ccOpen) return;

  const cardsRow = document.getElementById("ccCardsRow");
  cardsRow.innerHTML = `
    <div class="cc-card">
      <span class="cc-card-tag">Armazenamento SSD</span>
      <h4>667,2 GB Livres</h4>
      <p>0 jogos instalados · M.2 Ultra-High Speed</p>
      <div class="cc-progress"><div style="width:2%"></div></div>
    </div>
    <div class="cc-card">
      <span class="cc-card-tag" style="color:#e2e8f0">Notificações</span>
      <h4>Sistema Atualizado</h4>
      <p>Software do sistema PS5 v26.02-10.40</p>
      <div class="cc-progress"><div style="width:100%;background:#22c55e"></div></div>
    </div>
    <div class="cc-card">
      <span class="cc-card-tag" style="color:#facc15">Controle Sem Fio</span>
      <h4>DualSense (100%)</h4>
      <p>Microfone: ${state.micMuted ? "Silenciado" : "Ativo"}</p>
      <div class="cc-progress"><div style="width:100%;background:#facc15"></div></div>
    </div>
  `;

  document.getElementById("ccPowerPopup").classList.toggle("hidden", !state.powerPopup);

  const dock = document.getElementById("ccDock");
  dock.innerHTML = "";
  CC_ITEMS.forEach((it, i) => {
    const b = document.createElement("button");
    b.className = "cc-dock-btn" + (i === state.ccIdx ? " selected" : "");
    const icon = {home:"home",switch:"switch",notif:"bell",friends:"gamebase",music:"music",sound:"sound",mic:"mic",acc:"dualsense",profile:"avatar",power:"power"}[it.id];
    const img = document.createElement("img");
    img.src = `assets/${icon === "avatar" ? "avatar" : "ic_" + icon}.png`;
    img.alt = "";
    b.appendChild(img);
    b.title = it.label;
    b.onclick = () => {
      state.ccIdx = i;
      triggerControlCenterItem(it);
    };
    dock.appendChild(b);
  });

  document.getElementById("ccLabelBar").textContent = CC_ITEMS[state.ccIdx].label;
}

function renderSettings() {
  document.getElementById("settingsHeaderTitle").textContent = state.langPT ? "Configurações" : "Settings";
  document.querySelector(".settings-grid").classList.toggle("in-rows", state.setInRows);
  document.getElementById("settingsHeaderTitle").textContent = state.setInRows ? SETTINGS_MENU[state.setCatIdx].cat : (state.langPT ? "Configurações" : "Settings");
  const catsEl = document.getElementById("settingsCats");
  catsEl.innerHTML = "";
  SETTINGS_MENU.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "set-cat-btn" + (i === state.setCatIdx ? " selected" : "");
    const icon = ["globe", "gamebase", "gear", "storage", "sound", "home", "dualsense"][i];
    b.innerHTML = `<img src="assets/ic_${icon}.png" alt=""> <span>${c.cat}</span>`;
    b.onclick = () => {
      playSound("nav");
      state.setCatIdx = i;
      state.setRowIdx = 0;
      state.setInRows = true;
      renderSettings();
    };
    catsEl.appendChild(b);
  });

  const curCat = SETTINGS_MENU[state.setCatIdx];
  document.getElementById("settingsCatTitle").textContent = curCat.cat;
  document.getElementById("settingsCatSub").textContent = curCat.sub;

  const rowsEl = document.getElementById("settingsRows");
  rowsEl.innerHTML = "";
  curCat.rows.forEach((r, j) => {
    const div = document.createElement("div");
    div.className = "set-row" + (j === state.setRowIdx ? " selected" : "");
    div.innerHTML = `<span>${r.k}</span><strong>${r.v}</strong>`;
    div.onclick = () => {
      state.setRowIdx = j;
      toggleSettingRow(r);
      renderSettings();
    };
    rowsEl.appendChild(div);
  });
}

function openItemModal(type) {
  playSound("confirm");
  state.modal = type;
  renderModal();
}

function closeModal() {
  playSound("back");
  state.modal = null;
  renderModal();
}

function renderModal() {
  const overlay = document.getElementById("modalOverlay");
  const card = document.getElementById("modalCard");
  if (!state.modal) {
    overlay.classList.add("hidden");
    return;
  }
  overlay.classList.remove("hidden");
  const item = getCurrentList()[getCurrentIndex()];

  let bodyHtml = "";
  if (state.modal === "LIBRARY") {
    bodyHtml = `
      <p style="font-size:0.9rem;color:#fff;font-weight:600">Nenhum jogo instalado no console PS5.</p>
      <p style="font-size:0.8rem;color:#94a3b8">Espaço livre no armazenamento do console (SSD M.2): <strong>667,2 GB de 667,2 GB (100%)</strong>.</p>
    `;
  } else if (state.modal === "GALLERY") {
    bodyHtml = `
      <p style="font-size:0.9rem;color:#fff;font-weight:600">Nenhuma captura de tela ou videoclipe salvo.</p>
      <p style="font-size:0.8rem;color:#94a3b8">Pressione o botão <strong>Criar</strong> no controle sem fio DualSense para registrar fotos ou vídeos.</p>
    `;
  } else if (state.modal === "REMOTE") {
    bodyHtml = `
      <p style="font-size:0.82rem;color:#94a3b8">Código de vinculação do PS Remote Play:</p>
      <div style="font-size:1.5rem;font-weight:800;letter-spacing:0.12em;color:#facc15;padding:6px 0">4829 — 7104</div>
      <p style="font-size:0.76rem;color:#cbd5e1">Insira este código no aplicativo PS Remote Play conectado à mesma rede.</p>
    `;
  } else if (state.modal === "SEARCH") {
    bodyHtml = `
      <div style="padding:9px 14px;border-radius:10px;background:rgba(255,255,255,0.08);border:1px solid #4db2ff;font-size:0.84rem">
        Pesquisar configurações do sistema, rede ou usuários_
      </div>
      <p style="font-size:0.78rem;color:#94a3b8">Nenhum jogo instalado no armazenamento local.</p>
    `;
  } else if (state.modal === "OPTIONS") {
    bodyHtml = `
      <div class="set-row"><span>Versão do Software do Sistema</span><strong>26.02-10.40.00</strong></div>
      <div class="set-row"><span>Local de Instalação</span><strong>Sistema Interno PS5</strong></div>
    `;
  } else {
    bodyHtml = `
      <p style="font-size:0.84rem;color:#e2e8f0">${item.tagline}</p>
      <div class="set-row"><span>${item.widget.tag}</span><strong>${item.widget.main} · ${item.widget.sub}</strong></div>
    `;
  }

  card.innerHTML = `
    <div style="display:flex;align-items:center;gap:14px">
      <img src="${item.icon}" alt="" style="width:56px;height:56px;border-radius:13px" />
      <div>
        <div style="font-size:0.65rem;font-weight:700;letter-spacing:0.07em;color:#4db2ff">${item.kicker}</div>
        <h3 style="font-size:1.12rem;margin-top:2px">${state.modal === "SEARCH" ? "Pesquisa do Sistema" : item.logoMain}</h3>
      </div>
    </div>
    ${bodyHtml}
    <div style="display:flex;justify-content:flex-end;margin-top:6px">
      <button class="ps5-cta-pill focused" id="btnCloseModal" style="height:34px;font-size:0.8rem">Fechar (○)</button>
    </div>
  `;
  document.getElementById("btnCloseModal").onclick = closeModal;
}

function triggerControlCenterItem(it) {
  playSound("confirm");
  if (it.id === "home") {
    state.ccOpen = false;
    state.powerPopup = false;
    state.focus = "CAROUSEL";
  } else if (it.id === "mic") {
    state.micMuted = !state.micMuted;
    showToast(state.micMuted ? "Microfone silenciado." : "Microfone ativado.");
  } else if (it.id === "sound") {
    state.ccOpen = false;
    state.setInRows = false;
    state.view = "SETTINGS";
    state.setCatIdx = 4;
  } else if (it.id === "power") {
    state.powerPopup = !state.powerPopup;
  } else {
    showToast(it.label);
  }
  renderAll();
}

function toggleSettingRow(row) {
  playSound("confirm");
  if (row.action === "sfx") {
    state.sfxOn = !state.sfxOn;
    row.v = state.sfxOn ? "Ativado" : "Desativado";
  } else if (row.action === "vol") {
    const pct = Math.round(state.volume * 100);
    const next = pct >= 100 ? 40 : pct + 20;
    state.volume = next / 100;
    row.v = `${next}%`;
  } else if (row.action === "particles") {
    state.particlesOn = !state.particlesOn;
    row.v = state.particlesOn ? "Ativado" : "Desativado";
  } else if (row.action === "lang") {
    state.langPT = !state.langPT;
    row.v = state.langPT ? "Português (Brasil)" : "English (US)";
  } else if (row.toggle) {
    const cur = row.toggle.indexOf(row.v);
    row.v = row.toggle[(cur + 1) % row.toggle.length];
  } else {
    showToast(`${row.k}: ${row.v}`);
  }
}

// ============================================================================
// UNIFIED PSP INPUT CONTROLLER
// ============================================================================
function handlePSPButton(btn) {
  if (btn === "VOLUP") {
    state.volume = Math.min(1, state.volume + 0.1);
    showToast(`Volume: ${Math.round(state.volume * 100)}%`);
    return;
  }
  if (btn === "VOLDOWN") {
    state.volume = Math.max(0, state.volume - 0.1);
    showToast(`Volume: ${Math.round(state.volume * 100)}%`);
    return;
  }

  if (state.view === "BOOT") {
    if (["CROSS", "START", "HOME", "SELECT"].includes(btn)) {
      playSound("boot");
      state.view = "LOGIN";
      renderAll();
    }
    return;
  }

  if (state.view === "LOGIN") {
    if (["CROSS", "START", "HOME"].includes(btn)) {
      playSound("confirm");
      state.view = "HOME";
      showToast("Bem-vindo ao PlayStation 5.");
      renderAll();
    } else if (btn === "CIRCLE") {
      playSound("back");
      state.view = "BOOT";
      renderAll();
    }
    return;
  }

  if (state.view === "REST") {
    if (["CROSS", "START", "HOME", "SELECT"].includes(btn)) {
      playSound("boot");
      state.view = "BOOT";
      renderAll();
    }
    return;
  }

  if (state.modal) {
    if (["CIRCLE", "CROSS"].includes(btn)) closeModal();
    return;
  }

  if (state.view === "SETTINGS") {
    const curCat = SETTINGS_MENU[state.setCatIdx];
    if (btn === "CIRCLE" || btn === "TRIANGLE") {
      playSound("back");
      if (state.setInRows) state.setInRows = false;
      else state.view = "HOME";
      renderAll();
    } else if (btn === "UP" || btn === "DOWN") {
      const delta = btn === "UP" ? -1 : 1;
      if (state.setInRows) state.setRowIdx = (state.setRowIdx + delta + curCat.rows.length) % curCat.rows.length;
      else state.setCatIdx = (state.setCatIdx + delta + SETTINGS_MENU.length) % SETTINGS_MENU.length;
      playSound("nav"); renderSettings();
    } else if (btn === "CROSS" || btn === "RIGHT") {
      if (!state.setInRows) { state.setInRows = true; state.setRowIdx = 0; }
      else if (btn === "CROSS") toggleSettingRow(curCat.rows[state.setRowIdx]);
      playSound("confirm"); renderSettings();
    } else if (btn === "LEFT" && state.setInRows) {
      state.setInRows = false; renderSettings();
    }
    return;
  }

  if (state.ccOpen) {
    if (["HOME", "SELECT", "START", "CIRCLE"].includes(btn)) {
      if (state.powerPopup) state.powerPopup = false;
      else state.ccOpen = false;
      playSound("back");
      renderAll();
      return;
    }
    if (state.powerPopup && btn === "CROSS") {
      playSound("back");
      state.ccOpen = false;
      state.powerPopup = false;
      state.view = "REST";
      renderAll();
      return;
    }
    if (btn === "LEFT") {
      state.ccIdx = (state.ccIdx + CC_ITEMS.length - 1) % CC_ITEMS.length;
      state.powerPopup = false;
      playSound("nav");
      renderControlCenter();
    } else if (btn === "RIGHT") {
      state.ccIdx = (state.ccIdx + 1) % CC_ITEMS.length;
      state.powerPopup = false;
      playSound("nav");
      renderControlCenter();
    } else if (btn === "CROSS") {
      triggerControlCenterItem(CC_ITEMS[state.ccIdx]);
    }
    return;
  }

  // HOME NORMAL NAVIGATION
  if (["HOME", "SELECT", "START"].includes(btn)) {
    state.ccOpen = true;
    state.powerPopup = false;
    playSound("confirm");
    renderAll();
    return;
  }

  if (btn === "L" && state.tab !== "games") {
    state.tab = "games";
    state.focus = "CAROUSEL";
    playSound("nav");
    renderAll();
    return;
  }
  if (btn === "R" && state.tab !== "media") {
    state.tab = "media";
    state.focus = "CAROUSEL";
    playSound("nav");
    renderAll();
    return;
  }
  if (btn === "TRIANGLE") {
    playSound("confirm");
    state.setInRows = false;
    state.view = "SETTINGS";
    renderAll();
    return;
  }
  if (btn === "SQUARE") {
    openItemModal("OPTIONS");
    return;
  }

  const list = getCurrentList();
  const idx = getCurrentIndex();

  if (state.focus === "TOPBAR") {
    if (btn === "LEFT") { state.topIdx = (state.topIdx + 2) % 3; playSound("nav"); }
    else if (btn === "RIGHT") { state.topIdx = (state.topIdx + 1) % 3; playSound("nav"); }
    else if (btn === "DOWN" || btn === "CIRCLE") { state.focus = "CAROUSEL"; playSound("nav"); }
    else if (btn === "CROSS") {
      if (state.topIdx === 0) openItemModal("SEARCH");
      else if (state.topIdx === 1) { playSound("confirm"); state.setInRows = false;
    state.view = "SETTINGS"; }
      else showToast("Perfil: Usuário 1 (Online)");
    }
    renderAll();
  } else if (state.focus === "CAROUSEL") {
    if (btn === "LEFT" && idx > 0) { setCurrentIndex(idx - 1); playSound("nav"); renderAll(); }
    else if (btn === "RIGHT" && idx < list.length - 1) { setCurrentIndex(idx + 1); playSound("nav"); renderAll(); }
    else if (btn === "UP") { state.focus = "TOPBAR"; playSound("nav"); renderAll(); }
    else if (btn === "DOWN") { state.focus = "ACTION"; state.actionIdx = 0; playSound("nav"); renderAll(); }
    else if (btn === "CROSS") openItemModal(list[idx].modal);
  } else if (state.focus === "ACTION") {
    if (btn === "UP" || btn === "CIRCLE") { state.focus = "CAROUSEL"; playSound("nav"); renderAll(); }
    else if (btn === "LEFT") { state.actionIdx = 0; playSound("nav"); renderAll(); }
    else if (btn === "RIGHT") {
      if (state.actionIdx === 0) state.actionIdx = 1;
      else state.focus = "WIDGET";
      playSound("nav");
      renderAll();
    } else if (btn === "CROSS") {
      openItemModal(state.actionIdx === 1 ? "OPTIONS" : list[idx].modal);
    }
  } else if (state.focus === "WIDGET") {
    if (btn === "LEFT") { state.focus = "ACTION"; state.actionIdx = 1; playSound("nav"); renderAll(); }
    else if (btn === "UP" || btn === "CIRCLE") { state.focus = "CAROUSEL"; playSound("nav"); renderAll(); }
    else if (btn === "CROSS") {
      playSound("confirm");
      state.setInRows = false;
    state.view = "SETTINGS";
      state.setCatIdx = 3;
      renderAll();
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-psp]").forEach((btnEl) => {
    const code = btnEl.dataset.psp;
    btnEl.addEventListener("click", () => {
      btnEl.classList.add("pressed");
      setTimeout(() => btnEl.classList.remove("pressed"), 130);
      handlePSPButton(code);
    });
  });

  document.getElementById("btnBootPS").onclick = () => handlePSPButton("HOME");
  document.getElementById("loginUserCard").onclick = () => handlePSPButton("CROSS");
  document.getElementById("btnAddUser").onclick = () => showToast("Criar novo perfil de usuário do sistema PS5.");
  document.getElementById("tabGames").onclick = () => handlePSPButton("L");
  document.getElementById("tabMedia").onclick = () => handlePSPButton("R");
  document.getElementById("topBtnSearch").onclick = () => openItemModal("SEARCH");
  document.getElementById("topBtnSettings").onclick = () => {
    playSound("confirm");
    state.setInRows = false;
    state.view = "SETTINGS";
    renderAll();
  };
  document.getElementById("topBtnProfile").onclick = () => showToast("Usuário 1 · Online na PlayStation Network");

  document.querySelectorAll("[data-power]").forEach((el) => {
    el.onclick = () => {
      const act = el.dataset.power;
      state.ccOpen = false;
      state.powerPopup = false;
      playSound(act === "rest" ? "back" : "boot");
      state.view = act === "rest" ? "REST" : "BOOT";
      renderAll();
    };
  });

  document.getElementById("viewRest").onclick = () => handlePSPButton("HOME");

  document.getElementById("btnToggleShell").onclick = () => {
    const shell = document.getElementById("pspConsole");
    const isFull = shell.classList.toggle("fullscreen-mode");
    document.getElementById("shellModeLabel").textContent = isFull
      ? "Mostrar Console PSP"
      : "Modo Tela Cheia";
  };

  const keyMap = {
    ArrowUp: "UP",
    ArrowDown: "DOWN",
    ArrowLeft: "LEFT",
    ArrowRight: "RIGHT",
    Enter: "CROSS",
    KeyZ: "CROSS",
    Backspace: "CIRCLE",
    Escape: "CIRCLE",
    KeyX: "CIRCLE",
    KeyA: "SQUARE",
    KeyC: "TRIANGLE",
    KeyQ: "L",
    KeyE: "R",
    Space: "HOME",
    ShiftLeft: "SELECT"
  };

  window.addEventListener("keydown", (e) => {
    const mapped = keyMap[e.code];
    if (mapped) {
      e.preventDefault();
      const btnEl = document.querySelector(`[data-psp="${mapped}"]`);
      if (btnEl) {
        btnEl.classList.add("pressed");
        setTimeout(() => btnEl.classList.remove("pressed"), 120);
      }
      handlePSPButton(mapped);
    }
  });

  function updateClock() {
    const now = new Date();
    const str = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    document.getElementById("ps5Clock").textContent = str;
    document.getElementById("ps5ClockSettings").textContent = str;
  }
  updateClock();
  setInterval(updateClock, 10000);

  // Subtle floating golden dust particles (stock PS5 ambient UI)
  const canvas = document.getElementById("particleCanvas");
  const ctx = canvas.getContext("2d");
  const pts = Array.from({ length: 36 }, () => ({
    x: Math.random() * 960,
    y: Math.random() * 544,
    vx: (Math.random() - 0.35) * 0.38,
    vy: -0.15 - Math.random() * 0.38,
    r: 1.1 + Math.random() * 2.1,
    a: 0.2 + Math.random() * 0.55
  }));

  function tick() {
    ctx.clearRect(0, 0, 960, 544);
    if (state.particlesOn && state.view !== "REST") {
      for (const p of pts) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -6) { p.y = 550; p.x = Math.random() * 960; }
        if (p.x < -6) p.x = 966;
        if (p.x > 966) p.x = -6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 222, 160, ${p.a * 0.72})`;
        ctx.fill();
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  renderAll();
});
