-- ============================================================================
-- PLAYSTATION 5 ORIGINAL SYSTEM UI FOR SONY PSP (Native 480x272 via ONElua)
-- ============================================================================
-- Interface 100% pura e original do sistema PS5 (SEM jogos instalados!):
--   * Tela de Boot original: circulo duplo com a logo PlayStation oficial
--     ("Pressione o botao PS no seu controle.") e bokeh dourado flutuante
--   * Login de Usuario do Sistema PS5
--   * Aba Jogos limpa de fabrica: apenas os recursos nativos do sistema PS5:
--     PlayStation Store, Boas-vindas (Explorar), PlayStation Plus,
--     Remote Play (Uso Remoto), Galeria de Midia e Biblioteca de Jogos (0 jogos)
--   * Aba Midia original: TV e Video, Musica, Capturas e Todos os Apps
--   * Control Center oficial ao apertar o Botao PS (SELECT / START):
--     Inicio, Alternador, Notificacoes, Game Base, Musica, Som, Microfone,
--     Acessorios, Perfil e Energia (Modo de Repouso com barra ambar)
--   * Menu completo de Configuracoes do Sistema PS5 (Triangulo ou engrenagem)
-- ============================================================================

if os.cpu then pcall(os.cpu, 333) end
if screen.bilinear then pcall(screen.bilinear, 1) end
if buttons.analogtodpad then pcall(buttons.analogtodpad, 40) end

-- Paleta oficial da UI do PS5
local C_WHITE      = color.new(255, 255, 255)
local C_OFFWHITE   = color.new(228, 234, 246)
local C_MUTED      = color.new(152, 164, 186)
local C_DIM        = color.new(96, 108, 130)
local C_BLACK      = color.new(6, 8, 15)
local C_PS_BLUE    = color.new(0, 112, 209)
local C_PS_GLOW    = color.new(82, 178, 255)
local C_GOLD       = color.new(250, 204, 21)
local C_GREEN      = color.new(46, 213, 115)
local C_RED        = color.new(235, 55, 75)

local C_GLASS_DARK = color.new(12, 16, 28, 220)
local C_GLASS_CARD = color.new(22, 28, 44, 205)
local C_GLASS_SEL  = color.new(255, 255, 255, 240)
local C_GLASS_PILL = color.new(28, 34, 52, 195)
local C_BAR_BG     = color.new(55, 65, 85, 180)
local C_SHADOW     = color.new(0, 0, 0, 175)
local C_OVERLAY    = color.new(4, 6, 14, 200)

-- Carregador seguro de audio
local function safeSound(p)
    if sound and sound.load then
        local ok, s = pcall(sound.load, p)
        if ok then return s end
    end
    return nil
end

local sfx = {
    nav     = safeSound("audio/nav.wav"),
    confirm = safeSound("audio/confirm.wav"),
    back    = safeSound("audio/back.wav"),
    boot    = safeSound("audio/boot.wav")
}

local soundEnabled = true
local uiVolume = 85

local function playSfx(s)
    if soundEnabled and s and sound and sound.play then
        if sound.vol then pcall(sound.vol, s, uiVolume) end
        pcall(sound.play, s)
    end
end

-- Cache seguro de imagens
local imgCache = {}
local function getImg(path)
    if imgCache[path] ~= nil then
        return imgCache[path] or nil
    end
    local ok, im = pcall(image.load, path)
    if ok and im then
        imgCache[path] = im
        return im
    end
    imgCache[path] = false
    return nil
end

local imgBootBg  = getImg("assets/bg_boot.png")
local imgBootBtn = getImg("assets/ps_boot_btn.png")
local imgAvatar  = getImg("assets/avatar.png")

-- ============================================================================
-- ITENS NATIVOS DO SISTEMA PS5 (SEM NENHUM JOGO INSTALADO!)
-- ============================================================================

local systemHomeItems = {
    {
        id = "store",
        title = "PlayStation Store",
        kicker = "PLAYSTATION NETWORK",
        logoMain = "PlayStation Store",
        tagline = "Descubra novidades, complementos e recursos para o seu console PS5.",
        cta = "Abrir",
        bg = "assets/bg_store.png",
        icon = "sys_store",
        modal = "STORE",
        cards = {
            { tag = "DESTAQUE DO SISTEMA", title = "Novidades da Semana", sub = "Explore o catalogo digital" },
            { tag = "CARTEIRA PSN", title = "Saldo: R$ 0,00", sub = "Resgatar codigo ou cartao" }
        }
    },
    {
        id = "explore",
        title = "Boas-vindas",
        kicker = "PLAYSTATION 5 SYSTEM SOFTWARE",
        logoMain = "Boas-vindas ao PS5",
        tagline = "Seu hub central com widgets de armazenamento, bateria, amigos e sistema.",
        cta = "Personalizar",
        bg = "assets/bg_home.png",
        icon = "sys_explore",
        modal = "EXPLORE",
        cards = {
            { tag = "ARMAZENAMENTO DO CONSOLE", title = "667,2 GB Livres", sub = "Nenhum jogo instalado no SSD" },
            { tag = "CONTROLE SEM FIO", title = "DualSense Conectado", sub = "Bateria carregada (100%)" }
        }
    },
    {
        id = "plus",
        title = "PlayStation Plus",
        kicker = "SERVICOS PLAYSTATION",
        logoMain = "PlayStation Plus",
        tagline = "Multijogador online, armazenamento em nuvem de 100 GB e beneficios.",
        cta = "Ver Planos",
        bg = "assets/bg_plus.png",
        icon = "sys_plus",
        modal = "PLUS",
        cards = {
            { tag = "NUVEM PS5", title = "100,0 GB Disponiveis", sub = "Sincronizacao automatica ativa" },
            { tag = "PLANOS", title = "Essential / Extra / Deluxe", sub = "Gerenciar assinatura" }
        }
    },
    {
        id = "remote",
        title = "Remote Play",
        kicker = "CONECTIVIDADE DO SISTEMA",
        logoMain = "PS Remote Play",
        tagline = "Transmita e controle a interface do seu PS5 remotamente na rede local.",
        cta = "Vincular Dispositivo",
        bg = "assets/bg_home.png",
        icon = "sys_remote",
        modal = "REMOTE",
        cards = {
            { tag = "USO REMOTO", title = "Pronto para Parear", sub = "Codigo de 8 digitos disponivel" },
            { tag = "REDE LOCAL", title = "Latencia Ultra-Baixa", sub = "Conexao Wi-Fi 5GHz ativa" }
        }
    },
    {
        id = "gallery",
        title = "Galeria de Midia",
        kicker = "CAPTURAS DO SISTEMA",
        logoMain = "Galeria de Midia",
        tagline = "Visualize capturas de tela e videoclipes gravados pelo botao Criar.",
        cta = "Abrir Galeria",
        bg = "assets/bg_media.png",
        icon = "sys_gallery",
        modal = "GALLERY",
        cards = {
            { tag = "CAPTURAS", title = "0 Capturas Salvas", sub = "Pressione Criar para capturar" },
            { tag = "FORMATO HDR", title = "PNG / WebM 4K60", sub = "Qualidade maxima ativada" }
        }
    },
    {
        id = "library",
        title = "Biblioteca de Jogos",
        kicker = "COLECAO DO CONSOLE",
        logoMain = "Biblioteca de Jogos",
        tagline = "Nenhum jogo instalado no momento. Seus aplicativos do sistema ficam aqui.",
        cta = "Abrir Biblioteca",
        bg = "assets/bg_home.png",
        icon = "sys_library",
        modal = "LIBRARY",
        cards = {
            { tag = "INSTALADOS NO SSD", title = "0 Jogos Instalados", sub = "Espaco 100% livre (667,2 GB)" },
            { tag = "SUA COLECAO", title = "Conta PSN Vinculada", sub = "Pronto para novos downloads" }
        }
    }
}

-- Aba MIDIA original do sistema PS5 (sem apps de terceiros pre-instalados)
local systemMediaItems = {
    {
        id = "tv",
        title = "TV e Video",
        kicker = "CENTRAL DE MIDIA PS5",
        logoMain = "TV e Video",
        tagline = "Gerencie servicos de transmissao, reprodutor de disco Blu-ray 4K e HDR.",
        cta = "Configurar",
        bg = "assets/bg_media.png",
        icon = "sys_tv",
        modal = "MEDIA_INFO",
        cards = {
            { tag = "SAIDA DE VIDEO", title = "HDR10 Automatico", sub = "2160p / 60 Hz Sincronizado" },
            { tag = "REPRODUTOR DE DISCO", title = "Nenhum Disco Inserido", sub = "Ultra HD Blu-ray pronto" }
        }
    },
    {
        id = "music",
        title = "Musica",
        kicker = "AUDIO DO SISTEMA",
        logoMain = "Musica do Sistema",
        tagline = "Reproduza faixas de unidades USB ou servicos de audio no Control Center.",
        cta = "Abrir Reprodutor",
        bg = "assets/bg_media.png",
        icon = "sys_music",
        modal = "MEDIA_INFO",
        cards = {
            { tag = "TEMPEST 3D AUDIO", title = "Motor 3D Ativo", sub = "Espacializacao para fones" },
            { tag = "UNIDADE USB", title = "Nenhuma Midia USB", sub = "Conecte uma unidade com pasta MUSIC" }
        }
    },
    {
        id = "captures",
        title = "Galeria de Midia",
        kicker = "BOTAO CRIAR",
        logoMain = "Galeria de Midia",
        tagline = "Suas fotos e gravacoes do sistema PS5 organizadas por data.",
        cta = "Abrir",
        bg = "assets/bg_media.png",
        icon = "sys_gallery",
        modal = "GALLERY",
        cards = {
            { tag = "FAVORITOS", title = "Album Vazio", sub = "0 itens na Galeria de Midia" },
            { tag = "ARMAZENAMENTO", title = "0,0 MB Usados", sub = "667,2 GB disponiveis no SSD" }
        }
    },
    {
        id = "allapps",
        title = "Todos os Aplicativos",
        kicker = "BIBLIOTECA DE MIDIA",
        logoMain = "Todos os Aplicativos",
        tagline = "Veja e gerencie todos os utilitarios de midia do sistema PS5.",
        cta = "Ver Aplicativos",
        bg = "assets/bg_media.png",
        icon = "sys_apps",
        modal = "MEDIA_INFO",
        cards = {
            { tag = "APLICATIVOS DE MIDIA", title = "Sistema Limpo", sub = "Apenas utilitarios nativos PS5" },
            { tag = "CONTROLE DE MIDIA", title = "HDMI-CEC Ativo", sub = "Sincronizado com a TV" }
        }
    }
}

-- Dock oficial do Control Center (PS Button)
local ccItems = {
    { id = "home",     code = "HM", label = "Inicio",         desc = "Voltar para a tela inicial do sistema PS5" },
    { id = "switch",   code = "SW", label = "Alternador",     desc = "Nenhum jogo aberto em segundo plano" },
    { id = "notif",    code = "NT", label = "Notificacoes",   desc = "Software do sistema PS5 atualizado" },
    { id = "gamebase", code = "GB", label = "Game Base",      desc = "Grupos de voz, mensagens e amigos PSN" },
    { id = "music",    code = "MU", label = "Musica",         desc = "Som ambiente original do sistema PS5" },
    { id = "sound",    code = "SO", label = "Som",            desc = "Volume da TV / Fones e Audio 3D Tempest" },
    { id = "mic",      code = "MC", label = "Microfone",      desc = "Microfone do controle DualSense" },
    { id = "acc",      code = "DS", label = "Acessorios",     desc = "Controle Sem Fio DualSense (100%)" },
    { id = "profile",  code = "PR", label = "Perfil",         desc = "Usuario1 (Online na PlayStation Network)" },
    { id = "power",    code = "PW", label = "Energia",        desc = "Modo de Repouso, Reiniciar ou Desligar" }
}

-- Menu Completo de Configuracoes do Sistema PS5
local settingsMenu = {
    {
        cat = "Rede",
        sub = "Status da conexao, configurar conexao a Internet e teste de rede",
        rows = {
            { k = "Conexao a Internet", v = "Ativada", action = "toggle_net" },
            { k = "Status da PlayStation Network", v = "Sessao Iniciada" },
            { k = "Tipo de Conexao", v = "Wi-Fi 6 (5 GHz)" },
            { k = "Tipo de NAT", v = "Tipo 2" }
        }
    },
    {
        cat = "Usuarios e Contas",
        sub = "Conta PSN, perfil, privacidade e opcoes de login",
        rows = {
            { k = "Usuario Atual", v = "Usuario 1 (Principal)" },
            { k = "Login Automatico no PS5", v = "Desativado" },
            { k = "Status Online", v = "Aparecer Online" },
            { k = "Restricoes da Familia", v = "Padrao" }
        }
    },
    {
        cat = "Sistema",
        sub = "Software do sistema, idioma, data e hora e economia de energia",
        rows = {
            { k = "Software do Sistema PS5", v = "26.02-10.40.00" },
            { k = "Clock do Processador PSP", v = "333 MHz (Maximo)", action = "cpu" },
            { k = "Idioma do Sistema", v = "Portugues (Brasil)", action = "lang" },
            { k = "HDMI Device Link", v = "Ativado" }
        }
    },
    {
        cat = "Armazenamento",
        sub = "Armazenamento do console SSD M.2 (0 jogos instalados)",
        rows = {
            { k = "Capacidade Utilizavel (SSD)", v = "667,2 GB" },
            { k = "Jogos e Aplicativos", v = "0,0 MB (Sem jogos)" },
            { k = "Galeria de Midia", v = "0,0 MB" },
            { k = "Espaco Livre Disponivel", v = "667,2 GB (100%)" }
        }
    },
    {
        cat = "Som",
        sub = "Saida de audio, volume, microfone e Audio 3D Tempest",
        rows = {
            { k = "Efeitos Sonoros da Tela Inicial", v = "Ativado", action = "sfx" },
            { k = "Volume dos Efeitos da Interface", v = "85%", action = "vol" },
            { k = "Audio 3D (Tempest Engine)", v = "Ativado" },
            { k = "Musica da Tela Inicial", v = "Ativada" }
        }
    },
    {
        cat = "Tela e Video",
        sub = "Resolucao, VRR, 120 Hz, HDR, cor profunda e particulas",
        rows = {
            { k = "Resolucao de Saida", v = "Automatica (Widescreen)" },
            { k = "HDR (Alcance Dinamico Alto)", v = "Sempre Ativado" },
            { k = "Particulas de Luz do PS5", v = "Ativado", action = "particles" },
            { k = "Saida de 120 Hz", v = "Automatica" }
        }
    },
    {
        cat = "Acessorios",
        sub = "Controle Sem Fio DualSense, resposta tatil e gatilhos",
        rows = {
            { k = "Intensidade da Vibracao", v = "Forte (Padrao)" },
            { k = "Intensidade do Efeito de Gatilho", v = "Forte (Padrao)" },
            { k = "Brilho dos Indicadores do Controle", v = "Padrao" },
            { k = "Desligar Acessorios Apos", v = "30 Minutos" }
        }
    }
}

-- ============================================================================
-- ESTADO DA INTERFACE
-- ============================================================================
local state = "BOOT" -- "BOOT" -> "LOGIN" -> "HOME" | "SETTINGS" | "MODAL" | "REST"
local activeTab = 1 -- 1 = Jogos, 2 = Midia
local focusZone = "CAROUSEL" -- "TOPBAR", "CAROUSEL", "ACTION", "CARDS"
local topIdx = 2 -- 1=Busca, 2=Configuracoes, 3=Perfil
local gameIdx = 2 -- Inicia em "Boas-vindas" (Hub limpo do PS5)
local mediaIdx = 1
local actionIdx = 1 -- 1 = Botao principal, 2 = (...) Opcoes

local ccOpen = false
local ccIdx = 1
local ccPopup = nil

local setCatIdx = 3 -- Inicia em Sistema
local setRowIdx = 1
local setInRows = false

local modalType = nil
local modalIdx = 1

local particlesOn = true
local langPT = true
local micMuted = false
local netEnabled = true

local toastMsg = nil
local toastTimer = 0
local animTick = 0
local scrollOffset = 0.0

-- Particulas douradas/prateadas sutis do sistema PS5
local particles = {}
for i = 1, 30 do
    particles[i] = {
        x = math.random(0, 480),
        y = math.random(0, 272),
        vx = (math.random() - 0.35) * 0.32,
        vy = -0.12 - math.random() * 0.30,
        sz = math.random(1, 2),
        alpha = math.random(55, 180)
    }
end

local function showToast(msg)
    toastMsg = msg
    toastTimer = 150
end

local function txtW(str, scale)
    if screen and screen.textwidth then
        return screen.textwidth(str, scale or 0.6)
    end
    return #str * 7 * (scale or 0.6)
end

local function printTxt(x, y, str, scale, col, shadow)
    local sc = scale or 0.55
    if shadow ~= false then
        screen.print(x + 1, y + 1, str, sc, C_SHADOW)
    end
    screen.print(x, y, str, sc, col or C_WHITE)
end

local function printCenter(cx, y, str, scale, col)
    local w = txtW(str, scale)
    printTxt(math.floor(cx - w * 0.5), y, str, scale, col)
end

local function drawOutline(x, y, w, h, col)
    if draw.framerect then
        draw.framerect(x, y, w, h, col)
    elseif draw.rect then
        draw.rect(x, y, w, h, col)
    else
        draw.fillrect(x, y, w, 1, col)
        draw.fillrect(x, y + h - 1, w, 1, col)
        draw.fillrect(x, y, 1, h, col)
        draw.fillrect(x + w - 1, y, 1, h, col)
    end
end

local function drawBox(x, y, w, h, fillCol, borderCol)
    draw.fillrect(x, y, w, h, fillCol)
    if borderCol then
        drawOutline(x, y, w, h, borderCol)
    end
end

local function drawPill(x, y, w, h, fillCol, borderCol)
    draw.fillrect(x + 2, y, w - 4, h, fillCol)
    draw.fillrect(x, y + 2, 2, h - 4, fillCol)
    draw.fillrect(x + w - 2, y + 2, 2, h - 4, fillCol)
    if borderCol then
        draw.line(x + 2, y, x + w - 3, y, borderCol)
        draw.line(x + 2, y + h - 1, x + w - 3, y + h - 1, borderCol)
        draw.line(x, y + 2, x, y + h - 3, borderCol)
        draw.line(x + w - 1, y + 2, x + w - 1, y + h - 3, borderCol)
    end
end

local function updateParticles(warmGold)
    if not particlesOn then return end
    for i = 1, #particles do
        local p = particles[i]
        p.x = p.x + p.vx
        p.y = p.y + p.vy
        if p.y < -4 then p.y = 275; p.x = math.random(0, 480) end
        if p.x < -4 then p.x = 482 elseif p.x > 484 then p.x = -2 end
        local c = warmGold
            and color.new(255, 220, 155, p.alpha)
            or color.new(225, 232, 248, math.floor(p.alpha * 0.55))
        draw.fillrect(math.floor(p.x), math.floor(p.y), p.sz, p.sz, c)
    end
end

local function getClockStr()
    local ok, t = pcall(os.date, "%H:%M")
    if ok and t then return t end
    return "13:26"
end

local function getBattPct()
    if batt and batt.lifepercent then
        local ok, p = pcall(batt.lifepercent)
        if ok and type(p) == "number" and p >= 0 and p <= 100 then
            return p
        end
    end
    return 100
end

local function currentList()
    return (activeTab == 1) and systemHomeItems or systemMediaItems
end

local function currentIdx()
    return (activeTab == 1) and gameIdx or mediaIdx
end

local function setCurrentIdx(v)
    if activeTab == 1 then gameIdx = v else mediaIdx = v end
end

-- ============================================================================
-- TELAS DE RENDERIZACAO DA INTERFACE ORIGINAL DO PS5
-- ============================================================================

local function renderBoot()
    if imgBootBg then
        image.blit(imgBootBg, 0, 0)
    else
        screen.clear(C_BLACK)
    end
    updateParticles(true)

    local pulse = math.floor(185 + 65 * math.sin(animTick * 0.06))
    local promptStr = langPT
        and "Pressione o botao PS no seu controle."
        or "Press the PS button on your controller."
    printCenter(240, 62, promptStr, 0.54, color.new(235, 238, 248, pulse))

    -- Anel externo sutil respirando em volta do circulo oficial da logo PlayStation
    local rPulse = 34 + math.floor(3 * math.sin(animTick * 0.06))
    if draw.circle then
        pcall(draw.circle, 240, 146, rPulse, color.new(255, 255, 255, 75), 32)
    end

    if imgBootBtn then
        image.blit(imgBootBtn, 240 - 31, 146 - 31)
    end
end

local function renderLogin()
    if imgBootBg then
        image.blit(imgBootBg, 0, 0)
    else
        screen.clear(C_BLACK)
    end
    draw.fillrect(0, 0, 480, 272, color.new(6, 9, 18, 150))
    updateParticles(true)

    printCenter(240, 36, langPT and "Bem-vindo de volta ao PlayStation" or "Welcome Back to PlayStation", 0.66, C_WHITE)
    printCenter(240, 56, langPT and "Quem esta usando este controle?" or "Who is using this controller?", 0.46, C_MUTED)

    -- Circulo central de Perfil (estilo original PS5!)
    if draw.circle then
        pcall(draw.circle, 240, 126, 31, C_WHITE, 32)
        pcall(draw.circle, 240, 126, 27, color.new(34, 46, 74, 245), 32)
    else
        drawPill(212, 98, 56, 56, C_GLASS_CARD, C_WHITE)
    end
    if imgAvatar then
        image.blit(imgAvatar, 240 - 9, 126 - 9)
    end

    printCenter(240, 168, "Usuario 1", 0.60, C_WHITE)
    printCenter(240, 186, "[X] Entrar no Sistema", 0.45, C_PS_GLOW)
    printCenter(240, 236, "+ Adicionar Usuario     Opcoes de Energia", 0.40, C_MUTED)
end

local function renderTopBar()
    local gCol = (activeTab == 1) and C_WHITE or C_MUTED
    local mCol = (activeTab == 2) and C_WHITE or C_MUTED

    printTxt(22, 12, langPT and "Jogos" or "Games", (activeTab == 1) and 0.64 or 0.58, gCol)
    printTxt(78, 12, langPT and "Midia" or "Media", (activeTab == 2) and 0.64 or 0.58, mCol)

    if activeTab == 1 then
        draw.fillrect(22, 28, 36, 2, C_WHITE)
    else
        draw.fillrect(78, 28, 34, 2, C_WHITE)
    end

    -- Busca, Configuracoes, Perfil e Relogio no canto superior direito
    local icons = {
        { x = 342, w = 22 },
        { x = 368, w = 24 },
        { x = 396, w = 24, isAvatar = true }
    }

    for i, ic in ipairs(icons) do
        local isFocused = (focusZone == "TOPBAR" and topIdx == i and not ccOpen)
        if isFocused then
            drawPill(ic.x - 2, 8, ic.w + 4, 22, C_GLASS_PILL, C_WHITE)
        end
        if ic.isAvatar then
            if imgAvatar then
                image.blit(imgAvatar, ic.x + 3, 10)
            else
                drawPill(ic.x + 3, 10, 18, 18, C_PS_BLUE, C_WHITE)
            end
            draw.fillrect(ic.x + 17, 23, 4, 4, C_GREEN)
        elseif i == 1 then
            if draw.circle then pcall(draw.circle, ic.x + 9, 17, 5, C_WHITE, 16) end
            draw.line(ic.x + 13, 21, ic.x + 17, 25, C_WHITE)
        elseif i == 2 then
            if draw.circle then
                pcall(draw.circle, ic.x + 12, 19, 6, C_WHITE, 8)
                pcall(draw.circle, ic.x + 12, 19, 2, C_WHITE, 8)
            else
                printTxt(ic.x + 5, 12, "CFG", 0.42, C_WHITE)
            end
        end
    end

    printTxt(430, 12, getClockStr(), 0.58, C_OFFWHITE)
end

local function renderCarousel(list, selIdx)
    local targetScroll = (selIdx > 3) and ((selIdx - 3) * 40) or 0
    scrollOffset = scrollOffset + (targetScroll - scrollOffset) * 0.28

    local curX = 22 - math.floor(scrollOffset)
    local baseY = 36

    for i, item in ipairs(list) do
        local isSel = (i == selIdx)
        local sz = isSel and 48 or 34
        local y = isSel and baseY or (baseY + 4)

        if curX + sz > -10 and curX < 490 then
            if isSel then
                local bCol = (focusZone == "CAROUSEL" and not ccOpen) and C_WHITE or C_PS_GLOW
                drawBox(curX - 3, y - 3, sz + 6, sz + 6, color.new(255, 255, 255, 32), bCol)
                drawOutline(curX - 2, y - 2, sz + 4, sz + 4, bCol)
            end

            local icImg = getImg("assets/" .. item.icon .. (isSel and "_lg.png" or "_sm.png"))
            if icImg then
                image.blit(icImg, curX, y)
            else
                drawPill(curX, y, sz, sz, C_GLASS_CARD, isSel and C_WHITE or C_DIM)
            end

            if isSel then
                printTxt(curX + sz + 9, y + sz - 14, item.title, 0.50, C_OFFWHITE)
            end
        end

        curX = curX + sz + (isSel and 8 or 6)
    end
end

local function renderSystemDetails(item)
    local leftX = 24

    printTxt(leftX, 118, item.kicker, 0.39, C_PS_GLOW)
    printTxt(leftX, 132, item.logoMain, 0.76, C_WHITE)
    printTxt(leftX, 156, item.tagline, 0.44, C_OFFWHITE)

    -- Botoes originais da UI do PS5: [Abrir] e [...]
    local btnY = 198
    local focusMain = (focusZone == "ACTION" and actionIdx == 1 and not ccOpen)
    local focusDots = (focusZone == "ACTION" and actionIdx == 2 and not ccOpen)

    drawPill(leftX, btnY, 122, 26, focusMain and C_GLASS_SEL or C_GLASS_PILL, focusMain and C_WHITE or C_MUTED)
    printCenter(leftX + 61, btnY + 7, item.cta, 0.48, focusMain and C_BLACK or C_WHITE)

    local dotX = leftX + 130
    drawPill(dotX, btnY, 28, 26, focusDots and C_GLASS_SEL or C_GLASS_PILL, focusDots and C_WHITE or C_MUTED)
    printCenter(dotX + 14, btnY + 5, "...", 0.55, focusDots and C_BLACK or C_WHITE)

    -- Cartoes inferiores de status do Sistema PS5 (sem trofeus de jogos!)
    if item.cards and item.cards[1] then
        local c1 = item.cards[1]
        local tx, ty = 296, 184
        local focusCard = (focusZone == "CARDS" and not ccOpen)
        drawPill(tx, ty, 162, 54, C_GLASS_DARK, focusCard and C_WHITE or color.new(255, 255, 255, 45))
        printTxt(tx + 10, ty + 7, c1.tag, 0.34, C_PS_GLOW)
        printTxt(tx + 10, ty + 20, c1.title, 0.46, C_WHITE)
        printTxt(tx + 10, ty + 35, c1.sub, 0.36, C_MUTED)
    end

    if not ccOpen then
        draw.fillrect(0, 251, 480, 21, color.new(4, 6, 12, 175))
        printTxt(14, 255, "[L/R] Jogos/Midia   [X] Abrir   [/\\] Configuracoes   [SELECT] Botao PS", 0.39, C_MUTED)
    end
end

local function renderControlCenter()
    draw.fillrect(0, 0, 480, 272, color.new(4, 6, 14, 155))

    -- 3 Cartoes oficiais do Sistema no Control Center (Sem jogos!)
    drawPill(22, 92, 142, 86, C_GLASS_CARD, C_PS_GLOW)
    printTxt(30, 100, "ARMAZENAMENTO SSD", 0.35, C_PS_GLOW)
    printTxt(30, 115, "667,2 GB Livres", 0.48, C_WHITE)
    printTxt(30, 132, "0 jogos instalados", 0.39, C_OFFWHITE)
    printTxt(30, 146, "M.2 Ultra-High Speed", 0.36, C_MUTED)
    draw.fillrect(30, 162, 124, 4, C_BAR_BG)
    draw.fillrect(30, 162, 6, 4, C_PS_GLOW)

    drawPill(172, 92, 142, 86, C_GLASS_CARD, C_DIM)
    printTxt(180, 100, "NOTIFICACOES DO PS5", 0.35, C_WHITE)
    printTxt(180, 115, "Sistema Atualizado", 0.45, C_WHITE)
    printTxt(180, 132, "Versao 26.02-10.40.00", 0.38, C_MUTED)
    printTxt(180, 148, netEnabled and "Rede PSN: Conectado" or "Rede PSN: Offline", 0.38, netEnabled and C_GREEN or C_MUTED)

    drawPill(322, 92, 136, 86, C_GLASS_CARD, C_DIM)
    printTxt(330, 100, "CONTROLE DUALSENSE", 0.35, C_GOLD)
    printTxt(330, 115, "Bateria: " .. tostring(getBattPct()) .. "%", 0.45, C_GREEN)
    printTxt(330, 132, "Mic: " .. (micMuted and "Silenciado" or "Ativo"), 0.39, micMuted and C_RED or C_OFFWHITE)
    printTxt(330, 148, "Audio 3D Tempest ON", 0.37, C_MUTED)

    if ccPopup == "power" then
        drawPill(135, 30, 210, 56, C_GLASS_DARK, C_WHITE)
        printCenter(240, 38, "ENERGIA DO CONSOLE PS5", 0.44, C_PS_GLOW)
        printCenter(240, 54, "[X] Entrar no Modo de Repouso", 0.42, C_WHITE)
        printCenter(240, 69, "[Quadrado] Reiniciar   [/\\] Sair p/ XMB", 0.38, C_GOLD)
    end

    -- Dock inferior de circulos do Control Center (estilo original PS5!)
    local dockW = #ccItems * 40 + 12
    local dockX = math.floor((480 - dockW) * 0.5)
    local dockY = 200
    drawPill(dockX, dockY, dockW, 38, C_GLASS_DARK, color.new(255, 255, 255, 65))

    for i, it in ipairs(ccItems) do
        local ix = dockX + 8 + (i - 1) * 40
        local iy = dockY + 5
        local isSel = (i == ccIdx)
        if isSel then
            drawPill(ix, iy, 34, 28, C_WHITE, C_PS_GLOW)
            printCenter(ix + 17, iy + 8, it.code, 0.46, C_BLACK)
        else
            drawPill(ix, iy, 34, 28, C_GLASS_PILL, nil)
            printCenter(ix + 17, iy + 8, it.code, 0.44, C_OFFWHITE)
        end
    end

    local curCC = ccItems[ccIdx]
    printCenter(240, 243, curCC.label .. "  -  " .. curCC.desc, 0.43, C_WHITE)
    printCenter(240, 257, "[X] Confirmar   [O] ou [SELECT] Fechar Control Center", 0.38, C_MUTED)
end

local function renderSettings()
    local bg = getImg("assets/bg_home.png")
    if bg then image.blit(bg, 0, 0) else screen.clear(C_BLACK) end
    draw.fillrect(0, 0, 480, 272, color.new(6, 10, 20, 215))

    printTxt(22, 14, langPT and "Configuracoes" or "Settings", 0.72, C_WHITE)
    printTxt(430, 16, getClockStr(), 0.55, C_OFFWHITE)
    draw.line(22, 36, 458, 36, color.new(255, 255, 255, 45))

    local leftX = 20
    for i, c in ipairs(settingsMenu) do
        local ry = 44 + (i - 1) * 28
        local isSel = (i == setCatIdx)
        if isSel then
            local fill = (not setInRows) and C_WHITE or C_GLASS_PILL
            local tc = (not setInRows) and C_BLACK or C_WHITE
            drawPill(leftX, ry, 144, 24, fill, C_PS_GLOW)
            printTxt(leftX + 10, ry + 5, c.cat, 0.45, tc, setInRows)
        else
            drawPill(leftX, ry, 144, 24, color.new(18, 24, 38, 150), nil)
            printTxt(leftX + 10, ry + 5, c.cat, 0.44, C_MUTED)
        end
    end

    local catObj = settingsMenu[setCatIdx]
    local rx = 176
    printTxt(rx, 44, catObj.cat, 0.60, C_PS_GLOW)
    printTxt(rx, 60, catObj.sub, 0.38, C_MUTED)

    for j, row in ipairs(catObj.rows) do
        local ry = 80 + (j - 1) * 37
        local isRowSel = (setInRows and j == setRowIdx)
        drawPill(rx, ry, 284, 31, isRowSel and C_GLASS_SEL or C_GLASS_CARD, isRowSel and C_PS_GLOW or nil)
        local kCol = isRowSel and C_BLACK or C_WHITE
        local vCol = isRowSel and C_PS_BLUE or C_PS_GLOW
        printTxt(rx + 10, ry + 9, row.k, 0.43, kCol, not isRowSel)

        local vw = txtW(row.v, 0.43)
        printTxt(rx + 274 - vw, ry + 9, row.v, 0.43, vCol, not isRowSel)
    end

    if setCatIdx == 4 then
        draw.fillrect(rx, 232, 284, 7, C_BAR_BG)
        draw.fillrect(rx, 232, 8, 7, C_PS_BLUE)
    end

    draw.fillrect(0, 251, 480, 21, color.new(4, 6, 12, 195))
    printTxt(18, 255, setInRows and "[X] Alternar Valor   [O] Voltar Categorias" or "[Direita / X] Entrar   [O] Voltar para a Tela Inicial", 0.40, C_MUTED)
end

local function renderModal()
    draw.fillrect(0, 0, 480, 272, C_OVERLAY)
    local curItem = currentList()[currentIdx()]

    drawPill(64, 42, 352, 188, C_GLASS_DARK, C_WHITE)
    local ic = getImg("assets/" .. curItem.icon .. "_lg.png")
    if ic then image.blit(ic, 84, 60) end

    printTxt(142, 62, curItem.logoMain, 0.60, C_WHITE)
    printTxt(142, 82, curItem.kicker, 0.39, C_PS_GLOW)

    if modalType == "LIBRARY" then
        printTxt(84, 122, "Nenhum jogo instalado no console PS5.", 0.48, C_WHITE)
        printTxt(84, 142, "Espaco livre no SSD M.2: 667,2 GB de 667,2 GB (100%).", 0.42, C_MUTED)
        printTxt(84, 162, "Esta e a interface limpa original de fabrica do PS5.", 0.42, C_PS_GLOW)
    elseif modalType == "GALLERY" then
        printTxt(84, 122, "Nenhuma captura de tela ou videoclipe salvo.", 0.48, C_WHITE)
        printTxt(84, 142, "Use o botao Criar no controle DualSense para gravar.", 0.42, C_MUTED)
    elseif modalType == "REMOTE" then
        printTxt(84, 122, "Codigo de Vinculacao do PS Remote Play:", 0.44, C_MUTED)
        printTxt(84, 142, "4829 - 7104", 0.72, C_GOLD)
        printTxt(84, 168, "Digite este codigo no aplicativo PS Remote Play.", 0.40, C_OFFWHITE)
    elseif modalType == "SEARCH" then
        printTxt(84, 120, "Pesquisa do Sistema PS5:", 0.44, C_MUTED)
        drawPill(84, 138, 312, 26, C_GLASS_PILL, C_PS_GLOW)
        printTxt(94, 145, "> Configuracoes do Sistema, Rede, SSD_", 0.43, C_WHITE)
    elseif modalType == "OPTIONS" then
        printTxt(84, 122, "Informacoes do Aplicativo de Sistema:", 0.46, C_WHITE)
        printTxt(84, 142, "Versao: Sistema PS5 Nativo (26.02-10.40.00)", 0.42, C_MUTED)
        printTxt(84, 160, "Local: Armazenamento Interno Ultra-High Speed", 0.42, C_PS_GLOW)
    else
        printTxt(84, 124, curItem.tagline, 0.44, C_OFFWHITE)
        if curItem.cards and curItem.cards[1] then
            printTxt(84, 148, curItem.cards[1].tag .. ": " .. curItem.cards[1].title, 0.43, C_GOLD)
        end
    end

    printCenter(240, 202, "[O] ou [X] Voltar para a Interface do PS5", 0.44, C_PS_GLOW)
end

local function renderRestMode()
    screen.clear(C_BLACK)
    local glow = math.floor(90 + 145 * (0.5 + 0.5 * math.sin(animTick * 0.05)))
    draw.fillrect(40, 134, 400, 4, color.new(255, 145, 0, glow))
    draw.fillrect(90, 132, 300, 8, color.new(255, 145, 0, math.floor(glow * 0.35)))
    printCenter(240, 158, "Modo de Repouso do PS5", 0.55, color.new(255, 180, 75))
    printCenter(240, 178, "Mantendo controles carregados e sistema em espera...", 0.40, C_MUTED)
    printCenter(240, 224, "Pressione o botao PS [SELECT / START / X] para religar", 0.44, C_OFFWHITE)
end

-- ============================================================================
-- LOOP PRINCIPAL & CONTROLES
-- ============================================================================

while true do
    buttons.read()
    animTick = animTick + 1
    if power and power.tick and (animTick % 120 == 0) then pcall(power.tick) end

    if state == "BOOT" then
        if buttons.cross or buttons.start or buttons.select then
            playSfx(sfx.boot)
            state = "LOGIN"
        end

    elseif state == "LOGIN" then
        if buttons.cross or buttons.start then
            playSfx(sfx.confirm)
            state = "HOME"
            showToast("Bem-vindo ao PlayStation 5.")
        elseif buttons.circle then
            playSfx(sfx.back)
            state = "BOOT"
        end

    elseif state == "REST" then
        if buttons.cross or buttons.start or buttons.select then
            playSfx(sfx.boot)
            state = "BOOT"
        end

    elseif state == "SETTINGS" then
        local catObj = settingsMenu[setCatIdx]
        if not setInRows then
            if buttons.up then
                setCatIdx = (setCatIdx > 1) and (setCatIdx - 1) or #settingsMenu
                playSfx(sfx.nav)
            elseif buttons.down then
                setCatIdx = (setCatIdx < #settingsMenu) and (setCatIdx + 1) or 1
                playSfx(sfx.nav)
            elseif buttons.right or buttons.cross then
                setInRows = true
                setRowIdx = 1
                playSfx(sfx.confirm)
            elseif buttons.circle or buttons.triangle then
                playSfx(sfx.back)
                state = "HOME"
            end
        else
            if buttons.up then
                setRowIdx = (setRowIdx > 1) and (setRowIdx - 1) or #catObj.rows
                playSfx(sfx.nav)
            elseif buttons.down then
                setRowIdx = (setRowIdx < #catObj.rows) and (setRowIdx + 1) or 1
                playSfx(sfx.nav)
            elseif buttons.left or buttons.circle then
                setInRows = false
                playSfx(sfx.back)
            elseif buttons.cross then
                local r = catObj.rows[setRowIdx]
                playSfx(sfx.confirm)
                if r.action == "sfx" then
                    soundEnabled = not soundEnabled
                    r.v = soundEnabled and "Ativado" or "Desativado"
                elseif r.action == "vol" then
                    uiVolume = (uiVolume >= 100) and 40 or (uiVolume + 20)
                    r.v = tostring(uiVolume) .. "%"
                elseif r.action == "particles" then
                    particlesOn = not particlesOn
                    r.v = particlesOn and "Ativado" or "Desativado"
                elseif r.action == "lang" then
                    langPT = not langPT
                    r.v = langPT and "Portugues (Brasil)" or "English (US)"
                elseif r.action == "toggle_net" then
                    netEnabled = not netEnabled
                    r.v = netEnabled and "Ativada" or "Desativada"
                elseif r.action == "cpu" then
                    if r.v:find("333") then
                        os.cpu(222)
                        r.v = "222 MHz (Padrao)"
                    else
                        os.cpu(333)
                        r.v = "333 MHz (Maximo)"
                    end
                else
                    showToast(r.k .. ": " .. r.v)
                end
            end
        end

    elseif state == "MODAL" then
        if buttons.circle or buttons.cross then
            playSfx(sfx.back)
            state = "HOME"
            modalType = nil
        end

    elseif state == "HOME" then
        if ccOpen then
            if buttons.select or buttons.start or buttons.circle then
                if ccPopup then
                    ccPopup = nil
                    playSfx(sfx.back)
                else
                    ccOpen = false
                    playSfx(sfx.back)
                end
            elseif ccPopup == "power" then
                if buttons.cross then
                    playSfx(sfx.back)
                    ccOpen = false
                    ccPopup = nil
                    state = "REST"
                elseif buttons.square then
                    playSfx(sfx.boot)
                    ccOpen = false
                    ccPopup = nil
                    state = "BOOT"
                elseif buttons.triangle then
                    os.exit()
                end
            else
                if buttons.left then
                    ccIdx = (ccIdx > 1) and (ccIdx - 1) or #ccItems
                    ccPopup = nil
                    playSfx(sfx.nav)
                elseif buttons.right then
                    ccIdx = (ccIdx < #ccItems) and (ccIdx + 1) or 1
                    ccPopup = nil
                    playSfx(sfx.nav)
                elseif buttons.cross then
                    local it = ccItems[ccIdx]
                    playSfx(sfx.confirm)
                    if it.id == "home" then
                        ccOpen = false
                        focusZone = "CAROUSEL"
                    elseif it.id == "mic" then
                        micMuted = not micMuted
                        showToast(micMuted and "Microfone silenciado." or "Microfone ativado.")
                    elseif it.id == "sound" then
                        ccOpen = false
                        state = "SETTINGS"
                        setCatIdx = 5
                        setInRows = true
                    elseif it.id == "power" then
                        ccPopup = "power"
                    else
                        showToast(it.label .. ": " .. it.desc)
                    end
                end
            end
        else
            if buttons.select or buttons.start then
                ccOpen = true
                ccPopup = nil
                playSfx(sfx.confirm)
            elseif buttons.l then
                if activeTab ~= 1 then
                    activeTab = 1
                    focusZone = "CAROUSEL"
                    playSfx(sfx.nav)
                end
            elseif buttons.r then
                if activeTab ~= 2 then
                    activeTab = 2
                    focusZone = "CAROUSEL"
                    playSfx(sfx.nav)
                end
            elseif buttons.triangle then
                playSfx(sfx.confirm)
                state = "SETTINGS"
                setInRows = false
            elseif buttons.square then
                playSfx(sfx.confirm)
                modalType = "OPTIONS"
                state = "MODAL"
            elseif focusZone == "TOPBAR" then
                if buttons.left then
                    topIdx = (topIdx > 1) and (topIdx - 1) or 3
                    playSfx(sfx.nav)
                elseif buttons.right then
                    topIdx = (topIdx < 3) and (topIdx + 1) or 1
                    playSfx(sfx.nav)
                elseif buttons.down then
                    focusZone = "CAROUSEL"
                    playSfx(sfx.nav)
                elseif buttons.cross then
                    playSfx(sfx.confirm)
                    if topIdx == 1 then
                        modalType = "SEARCH"
                        state = "MODAL"
                    elseif topIdx == 2 then
                        state = "SETTINGS"
                        setInRows = false
                    else
                        showToast("Perfil: Usuario 1 (Online na PSN)")
                    end
                end
            elseif focusZone == "CAROUSEL" then
                local list = currentList()
                local idx = currentIdx()
                if buttons.left and idx > 1 then
                    setCurrentIdx(idx - 1)
                    playSfx(sfx.nav)
                elseif buttons.right and idx < #list then
                    setCurrentIdx(idx + 1)
                    playSfx(sfx.nav)
                elseif buttons.up then
                    focusZone = "TOPBAR"
                    playSfx(sfx.nav)
                elseif buttons.down then
                    focusZone = "ACTION"
                    actionIdx = 1
                    playSfx(sfx.nav)
                elseif buttons.cross then
                    playSfx(sfx.confirm)
                    modalType = list[idx].modal or "EXPLORE"
                    state = "MODAL"
                end
            elseif focusZone == "ACTION" then
                if buttons.up or buttons.circle then
                    focusZone = "CAROUSEL"
                    playSfx(sfx.nav)
                elseif buttons.left then
                    actionIdx = 1
                    playSfx(sfx.nav)
                elseif buttons.right then
                    if actionIdx == 1 then actionIdx = 2 else focusZone = "CARDS" end
                    playSfx(sfx.nav)
                elseif buttons.cross then
                    playSfx(sfx.confirm)
                    local cur = currentList()[currentIdx()]
                    modalType = (actionIdx == 2) and "OPTIONS" or (cur.modal or "EXPLORE")
                    state = "MODAL"
                end
            elseif focusZone == "CARDS" then
                if buttons.left then
                    focusZone = "ACTION"
                    actionIdx = 2
                    playSfx(sfx.nav)
                elseif buttons.up or buttons.circle then
                    focusZone = "CAROUSEL"
                    playSfx(sfx.nav)
                elseif buttons.cross then
                    playSfx(sfx.confirm)
                    state = "SETTINGS"
                    setCatIdx = 4
                    setInRows = false
                end
            end
        end
    end

    -- ================= RENDERIZACAO =================
    if state == "BOOT" then
        renderBoot()
    elseif state == "LOGIN" then
        renderLogin()
    elseif state == "REST" then
        renderRestMode()
    elseif state == "SETTINGS" then
        renderSettings()
    else
        local list = currentList()
        local idx = currentIdx()
        local curItem = list[idx]
        local bgImg = getImg(curItem.bg)
        if bgImg then image.blit(bgImg, 0, 0) else screen.clear(C_BLACK) end
        updateParticles(curItem.id == "explore" or curItem.id == "library" or curItem.id == "plus")
        renderTopBar()
        renderCarousel(list, idx)
        renderSystemDetails(curItem)

        if ccOpen then renderControlCenter() end
        if state == "MODAL" then renderModal() end
    end

    if toastMsg and toastTimer > 0 then
        toastTimer = toastTimer - 1
        local tw = math.min(270, txtW(toastMsg, 0.40) + 26)
        local tx = 470 - tw
        drawPill(tx, 34, tw, 24, color.new(20, 26, 42, 235), C_PS_GLOW)
        printTxt(tx + 10, 41, toastMsg, 0.40, C_WHITE)
    end

    screen.flip()
end
