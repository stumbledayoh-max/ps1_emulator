/* PsEng — editor (2D/3D). Sem dependências. O formato de projeto é o mesmo
 * lido por cli/psceng.py. */
(() => {
"use strict";

const NODE_TYPES = {
  node:      { label: "Node (contêiner)", dim: "any" },
  rect2d:    { label: "Retângulo 2D", dim: "2d" },
  camera2d:  { label: "Camera2D", dim: "2d" },
  mesh3d:    { label: "Malha 3D", dim: "3d" },
  camera3d:  { label: "Camera3D", dim: "3d" },
  sprite2d:  { label: "Sprite2D (textura)", dim: "2d" },
  body2d:    { label: "Corpo 2D (física)", dim: "2d" },
  tilemap2d: { label: "TileMap2D (grade)", dim: "2d" },
};
const imgCache = {};   // nome do asset -> HTMLImageElement
function getImg(name) {
  const ref = project.assets && project.assets[name];
  if (!ref) return null;
  if (!imgCache[name] || imgCache[name].src !== ref) {
    const im = new Image(); im.src = ref; im.onload = () => draw2 && mode === "2d" && draw2();
    imgCache[name] = im;
  }
  return imgCache[name];
}
/* tamanho efetivo do nó 2D (0 = tamanho da textura) */
function nodeSize(n) {
  let w = n.size?.[0] || 0, h = n.size?.[1] || 0;
  if (n.type === "sprite2d" && (!w || !h)) {
    const im = n.texture && getImg(n.texture);
    if (im && im.naturalWidth) { w = w || im.naturalWidth; h = h || im.naturalHeight; }
  }
  return [w, h];
}
const STORE_KEY = "psceng.project.v1";
const $ = (s) => document.querySelector(s);
const out = (msg, cls = "") => {
  const el = $("#output");
  const s = document.createElement("span");
  s.className = cls; s.textContent = new Date().toLocaleTimeString() + "  " + msg + "\n";
  el.appendChild(s); el.scrollTop = el.scrollHeight;
};

const CPP_TEMPLATE = `// C++ do jogo. A API é a mesma dos bloquinhos e da Lua.
#include <cstdio>

static int g_frames = 0;

extern "C" void pse_cpp_ready(void) {
    pse_print("c++: pronto");
}

extern "C" void pse_cpp_update(float dt) {
    (void)dt;
    g_frames++;
}
`;
const OPS = {
  set_pos:     { label: "definir posição", fields: ["node", "x", "y"] },
  move:        { label: "mover em", fields: ["node", "dx", "dy"] },
  set_vel:     { label: "definir velocidade", fields: ["node", "x", "y"] },
  if_pressed:  { label: "se botão apertado", fields: ["button"], branch: true },
  if_grounded: { label: "se no chão", fields: ["node"], branch: true },
  print:       { label: "imprimir", fields: ["text"] },
};
const BUTTONS = ["up", "down", "left", "right", "cross", "circle", "start", "select"];

function defaultProject() {
  return {
    format: "psceng-project", version: 1, name: "Novo Projeto", mainScene: "main",
    assets: {},
    scripts: { blocks: [], lua: "", cpp: CPP_TEMPLATE },
    scenes: { main: { clearColor: "#202030", nodes: [
      { id: "cam", name: "Camera3D", type: "camera3d", parent: null, pos: [0, 2, 5], rot: [-15, 0, 0], scale: [1, 1, 1], fov: 60 },
    ] } },
  };
}

let project = null, sceneName = "main", selId = null, mode = "2d", playing = false;
let uid = 1;
const keys = new Set();
const view2 = { x: 0, y: 0, zoom: 1 };
const orbit = { yaw: 0.6, pitch: 0.35, dist: 9 };

const scene = () => project.scenes[sceneName];
const nodes = () => scene().nodes;
const byId = (id) => nodes().find((n) => n.id === id);
const sel = () => (selId ? byId(selId) : null);

function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(project)); } catch (e) {} }
function load() {
  try { const s = localStorage.getItem(STORE_KEY); if (s) return JSON.parse(s); } catch (e) {}
  return defaultProject();
}
function changed() { save(); renderAll(); }

/* ---------- matemática (espelha pseng_core.c) ---------- */
function trs(n) {
  const d = Math.PI / 180;
  const [ax, ay, az] = (n.rot || [0, 0, 0]).map((v) => v * d);
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  const s = n.scale || [1, 1, 1], p = n.pos || [0, 0, 0];
  // Rz * Ry * Rx, depois escala por colunas
  const Rx = [1,0,0, 0,cx,-sx, 0,sx,cx], Ry = [cy,0,sy, 0,1,0, -sy,0,cy], Rz = [cz,-sz,0, sz,cz,0, 0,0,1];
  const mul3 = (a, b) => { const r = new Array(9).fill(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i*3+j] += a[i*3+k] * b[k*3+j]; return r; };
  const R = mul3(Rz, mul3(Ry, Rx));
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) R[r*3+c] *= s[c];
  return { R, p };
}
function worldOf(n) {
  // retorna {R (3x3), p} composto com pais
  let chain = [], cur = n;
  while (cur) { chain.unshift(cur); cur = cur.parent ? byId(cur.parent) : null; }
  let R = [1,0,0,0,1,0,0,0,1], p = [0, 0, 0];
  for (const c of chain) {
    const t = trs(c);
    // composição: P = P_parent + R_parent * (t.p), R = R_parent * t.R (escala já dentro de t.R)
    const np = [0,1,2].map((i) => p[i] + R[i*3+0]*t.p[0] + R[i*3+1]*t.p[1] + R[i*3+2]*t.p[2]);
    const nR = new Array(9).fill(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) nR[i*3+j] += R[i*3+k] * t.R[k*3+j];
    R = nR; p = np;
  }
  return { R, p };
}
const apply = (w, v) => [0,1,2].map((i) => w.R[i*3]*v[0] + w.R[i*3+1]*v[1] + w.R[i*3+2]*v[2] + w.p[i]);

/* ---------- árvore / inspetor ---------- */
function renderTree() {
  const ul = $("#tree"); ul.innerHTML = "";
  const walk = (parent, depth) => {
    for (const n of nodes()) {
      if ((n.parent || null) !== parent) continue;
      const li = document.createElement("li");
      li.style.paddingLeft = 6 + depth * 14 + "px";
      li.className = n.id === selId ? "sel" : "";
      li.innerHTML = `${icon(n.type)} ${esc(n.name)}<span class="tag">${NODE_TYPES[n.type]?.label.split(" ")[0] || n.type}</span>`;
      li.onclick = () => { selId = n.id; renderAll(); };
      ul.appendChild(li);
      walk(n.id, depth + 1);
    }
  };
  walk(null, 0);
  $("#scene-name").textContent = "· " + sceneName;
}
const icon = (t) => ({ node: "◦", rect2d: "▭", camera2d: "◎", mesh3d: "▣", camera3d: "◉", sprite2d: "🖼", body2d: "⬚", tilemap2d: "▦" }[t] || "•");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function renderFS() {
  const ul = $("#fs"); ul.innerHTML = "";
  const items = [["res://project.json", null]].concat(Object.keys(project.scenes).map((s) => [`res://scenes/${s}.pscn`, s]));
  for (const [label, sc] of items) {
    const li = document.createElement("li");
    li.textContent = (sc ? "▸ " : "✦ ") + label;
    if (sc === sceneName) li.classList.add("current");
    li.onclick = () => { if (sc) { sceneName = sc; selId = null; renderAll(); } };
    ul.appendChild(li);
  }
}

function field(label, html) { return `<div class="field"><label>${label}</label><div>${html}</div></div>`; }
const num = (k, v, idx, step = 0.1) => `<input type="number" step="${step}" data-k="${k}" data-i="${idx ?? ""}" value="${round(v)}">`;
const round = (v) => Math.round((+v || 0) * 1000) / 1000;
function renderInspector() {
  const n = sel(), body = $("#inspector-body");
  if (!n) { body.innerHTML = `<div style="color:var(--dim)">Selecione um nó na Cena.</div>`; return; }
  const vec3 = (k, def) => `<div class="vec">${[0,1,2].map((i) => num(k, (n[k] || def)[i], i)).join("")}</div>`;
  const vec2 = (k) => `<div class="vec2">${[0,1].map((i) => num(k, (n[k] || [0,0])[i], i, 1)).join("")}</div>`;
  const typeOpts = Object.entries(NODE_TYPES).map(([k, v]) => `<option value="${k}" ${k === n.type ? "selected" : ""}>${v.label}</option>`).join("");
  const parentOpts = `<option value="">(raiz)</option>` + nodes().filter((o) => o.id !== n.id && !isDescendant(o, n)).map((o) => `<option value="${o.id}" ${o.id === n.parent ? "selected" : ""}>${esc(o.name)}</option>`).join("");
  let h = `<div class="section">Nó</div>`;
  h += field("Nome", `<input type="text" data-k="name" value="${esc(n.name)}">`);
  h += field("Tipo", `<select data-k="type">${typeOpts}</select>`);
  h += field("Pai", `<select data-k="parent">${parentOpts}</select>`);
  h += `<div class="section">Transformação</div>`;
  h += field("Posição", vec3("pos", [0,0,0]));
  h += field("Rotação°", vec3("rot", [0,0,0]));
  h += field("Escala", vec3("scale", [1,1,1]));
  if (n.type === "rect2d") {
    h += `<div class="section">Retângulo 2D</div>`;
    h += field("Tamanho", vec2("size"));
    h += field("Cor", `<input type="color" data-k="color" value="${n.color || "#ffffff"}">`);
  }
  if (n.type === "sprite2d") {
    const names = Object.keys(project.assets || {});
    const opts = names.length ? names.map((k) => `<option value="${esc(k)}" ${k === n.texture ? "selected" : ""}>${esc(k)}</option>`).join("") : `<option value="">(importe uma textura)</option>`;
    h += `<div class="section">Sprite2D</div>`;
    h += field("Textura", `<select data-k="texture">${opts}</select>`);
    h += field("Tamanho", vec2("size") + `<div style="color:var(--dim);font-size:11px">0 = tamanho da textura</div>`);
    h += field("Tinta", `<input type="color" data-k="color" value="${n.color || "#ffffff"}">`);
    h += field("Quadros", `<input type="number" min="1" step="1" data-k="frames" value="${n.frames || 1}">`);
    h += field("FPS", `<input type="number" min="0" step="1" data-k="fps" value="${n.fps ?? 8}">`);
    h += field("Controlável", `<input type="checkbox" data-k="controllable" ${n.controllable ? "checked" : ""}>`);
  }
  if (n.type === "tilemap2d") {
    const names = Object.keys(project.assets || {});
    const opts = names.map((k) => `<option value="${esc(k)}" ${k === n.texture ? "selected" : ""}>${esc(k)}</option>`).join("");
    h += `<div class="section">TileMap2D</div>`;
    h += field("Atlas", `<select data-k="texture">${opts || "<option value=''>(importe uma textura)</option>"}</select>`);
    h += field("Tile (px)", `<input type="number" min="1" step="1" data-k="tile" value="${n.tile || 16}">`);
    h += field("Mapa", `<textarea data-k="map" rows="6" style="width:100%;font:12px ui-monospace,monospace">${esc(n.map || "")}</textarea>`);
    h += `<div style="color:var(--dim);font-size:11px">Uma linha por fileira. '.' vazio, 0-9 e A-Z = tile (sólido).</div>`;
  }
  if (n.type === "body2d") {
    h += `<div class="section">Corpo 2D (física AABB)</div>`;
    h += field("Tipo", `<select data-k="body"><option value="static" ${n.body !== "dynamic" ? "selected" : ""}>Estático (plataforma)</option><option value="dynamic" ${n.body === "dynamic" ? "selected" : ""}>Dinâmico (gravidade)</option></select>`);
    h += field("Tamanho", vec2("size"));
    h += field("Controlável", `<input type="checkbox" data-k="controllable" ${n.controllable ? "checked" : ""}>`);
    h += `<div style="color:var(--dim);font-size:11px">Filhos Sprite2D seguem o corpo. Pai do corpo: sem rotação.</div>`;
  }
  if (n.type === "mesh3d") {
    h += `<div class="section">Malha 3D</div>`;
    h += field("Forma", `<select data-k="shape"><option value="cube" ${n.shape !== "plane" ? "selected" : ""}>Cubo</option><option value="plane" ${n.shape === "plane" ? "selected" : ""}>Plano</option></select>`);
    h += field("Cor", `<input type="color" data-k="color" value="${n.color || "#ffffff"}">`);
  }
  if (n.type === "camera3d") h += `<div class="section">Câmera 3D</div>` + field("FOV°", num("fov", n.fov || 60, null, 1));
  if (n.type === "camera2d") h += `<div class="section">Câmera 2D</div>` + field("Segue jogador", `<input type="checkbox" data-k="controllable" ${n.controllable ? "checked" : ""}>`);
  if (n.type === "mesh3d" || n.type === "rect2d") h += field("Controlável", `<input type="checkbox" data-k="controllable" ${n.controllable ? "checked" : ""}>`);
  h += `<div class="section">Cena</div>`;
  h += field("Cor fundo", `<input type="color" data-k="__clear" value="${scene().clearColor || "#202030"}">`);
  body.innerHTML = h;
  body.querySelectorAll("[data-k]").forEach((el) => el.addEventListener("change", (e) => onEdit(e.target)));
}
function isDescendant(candidate, ancestor) {
  let p = candidate.parent;
  while (p) { if (p === ancestor.id) return true; const pn = byId(p); p = pn ? pn.parent : null; }
  return false;
}
function onEdit(el) {
  const n = sel(); const k = el.dataset.k;
  if (k === "__clear") { scene().clearColor = el.value; return changed(); }
  if (!n) return;
  if (k === "name") n.name = el.value.trim() || n.name;
  else if (k === "type") n.type = el.value;
  else if (k === "parent") { n.parent = el.value || null; }
  else if (k === "shape" || k === "color" || k === "texture" || k === "body") n[k] = el.value;
  else if (k === "frames") n.frames = Math.max(1, parseInt(el.value, 10) || 1);
  else if (k === "fps") n.fps = Math.max(0, +el.value || 0);
  else if (k === "tile") n.tile = Math.max(1, parseInt(el.value, 10) || 16);
  else if (k === "map") n.map = el.value.replace(/\r/g, "");
  else if (k === "controllable") n.controllable = el.checked;
  else if (k === "fov") n.fov = +el.value || 60;
  else {
    const i = +el.dataset.i;
    const defaults = { pos: [0,0,0], rot: [0,0,0], scale: [1,1,1], size: [0,0] };
    n[k] = (n[k] || defaults[k]).slice();
    n[k][i] = +el.value || 0;
  }
  changed();
}

/* ---------- ações ---------- */
function addNode() {
  const t = $("#add-type").value;
  const id = "n" + Date.now().toString(36) + (uid++);
  const base = { id, name: NODE_TYPES[t].label.split(" ")[0] + uid, type: t, parent: selId && byId(selId) ? selId : null,
    pos: [0,0,0], rot: [0,0,0], scale: [1,1,1] };
  if (t === "rect2d") Object.assign(base, { size: [64, 32], color: "#4a90e2" });
  if (t === "mesh3d") Object.assign(base, { shape: "cube", color: "#c08040" });
  if (t === "camera3d") base.fov = 60;
  if (t === "sprite2d") Object.assign(base, { size: [0, 0], color: "#ffffff", texture: Object.keys(project.assets || {})[0] || "" });
  if (t === "body2d") Object.assign(base, { body: "static", size: [64, 16], controllable: false });
  if (t === "tilemap2d") Object.assign(base, { tile: 16, texture: Object.keys(project.assets || {})[0] || "", map: "0000\n0000" });
  if (t === "mesh3d" || t === "rect2d") base.controllable = false;
  nodes().push(base); selId = id; changed();
  out(`Nó "${base.name}" (${t}) adicionado.`, "ok");
}
function deleteNode() {
  const n = sel(); if (!n) return;
  const del = new Set([n.id]);
  let grew = true;
  while (grew) { grew = false; for (const o of nodes()) if (o.parent && del.has(o.parent) && !del.has(o.id)) { del.add(o.id); grew = true; } }
  scene().nodes = nodes().filter((o) => !del.has(o.id));
  selId = null; changed(); out(`Removido: ${n.name} (${del.size} nó(s)).`);
}
function newScene() {
  const name = prompt("Nome da nova cena (letras, números e _):", "cena" + (Object.keys(project.scenes).length + 1));
  if (!name) return;
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return out(`nome inválido: ${name}`, "err");
  if (project.scenes[name]) return out(`a cena "${name}" já existe`, "err");
  project.scenes[name] = { clearColor: "#202030", nodes: [
    { id: "cam", name: "Camera3D", type: "camera3d", parent: null, pos: [0, 2, 5], rot: [-15, 0, 0], scale: [1,1,1], fov: 60 } ] };
  sceneName = name; selId = null; changed(); out(`Cena "${name}" criada.`, "ok");
}
function exportProject() {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = (project.name || "project").replace(/\s+/g, "_") + ".json";
  a.click(); out("Projeto exportado. Gere o build com: python3 psceng/cli/psceng.py export <arquivo>.json --target psp|ps2 -o build", "ok");
}
function importTexture(file) {
  if (file.size > 400 * 1024) out(`textura ${file.name} tem ${Math.round(file.size/1024)} KB — considere reduzir o PNG`, "err");
  const r = new FileReader();
  r.onload = () => {
    const name = file.name.replace(/\.png$/i, "").replace(/[^A-Za-z0-9_]/g, "_").replace(/^(\d)/, "_$1") || "tex";
    project.assets = project.assets || {};
    project.assets[name] = r.result;
    delete imgCache[name];
    changed(); out(`Textura "${name}" importada (${file.name}).`, "ok");
  };
  r.readAsDataURL(file);
}
function importProject(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const p = JSON.parse(r.result);
      if (p.format !== "psceng-project") throw new Error("não é um projeto PsEng");
      project = p; sceneName = p.mainScene in p.scenes ? p.mainScene : Object.keys(p.scenes)[0];
      selId = null; changed(); out(`Projeto "${p.name}" importado.`, "ok");
      const miss = missingFileAssets();
      if (miss.length) out(`Atenção: texturas ${miss.join(", ")} apontam para arquivos (caminho). O editor não lê arquivos do disco: importe os PNGs de novo (Projeto → Importar textura).`, "err");
    } catch (e) { out("falha ao importar: " + e.message, "err"); }
  };
  r.readAsText(file);
}

/* ---------- editor de scripts (modal) ---------- */
let scriptTab = "blocks";
function ensureScripts() {
  project.scripts = project.scripts || {};
  project.scripts.blocks = project.scripts.blocks || [];
  if (project.scripts.lua === undefined) project.scripts.lua = "";
  if (project.scripts.cpp === undefined) project.scripts.cpp = CPP_TEMPLATE;
}
function allNodeNames() {
  const names = new Set();
  for (const sc of Object.values(project.scenes)) for (const n of sc.nodes) if (n.name) names.add(n.name);
  return [...names];
}
function openScripts() { ensureScripts(); $("#script-modal").classList.remove("hidden"); renderScripts(); }
function closeScripts() { $("#script-modal").classList.add("hidden"); changed(); }
function renderScripts() {
  document.querySelectorAll("[data-stab]").forEach((b) => b.classList.toggle("active", b.dataset.stab === scriptTab));
  const body = $("#script-body");
  if (scriptTab === "blocks") return renderBlocks(body);
  if (scriptTab === "lua") {
    body.innerHTML = `<div style="color:var(--dim);margin-bottom:6px">Lua puro. Roda depois dos bloquinhos. Funções: on_ready() e on_update(dt).</div>
      <textarea class="code" id="ta-lua" spellcheck="false">${esc(project.scripts.lua)}</textarea>`;
    $("#ta-lua").oninput = (e) => { project.scripts.lua = e.target.value; save(); };
  } else if (scriptTab === "cpp") {
    body.innerHTML = `<div style="color:var(--dim);margin-bottom:6px">C++ compilado junto com o jogo (game_logic.cpp). Use extern "C" nos hooks.</div>
      <textarea class="code" id="ta-cpp" spellcheck="false">${esc(project.scripts.cpp)}</textarea>`;
    $("#ta-cpp").oninput = (e) => { project.scripts.cpp = e.target.value; save(); };
  } else {
    body.innerHTML = `<div class="help">
      <p>Os três tipos de script usam as mesmas funções.</p>
      <pre>pse.get_pos("Nome") -> x, y
pse.set_pos("Nome", x, y)      pse.move("Nome", dx, dy)
pse.set_vel("Nome", vx, vy)    -- corpos dinâmicos
pse.grounded("Nome") -> bool
pse.pressed("right") -> bool   -- up down left right cross circle start select
pse.print(texto)   pse.time() -> segundos</pre>
      <p>C++ (game_logic.cpp): <code>pse_get_pos</code>, <code>pse_set_pos</code>, <code>pse_move</code>, <code>pse_set_vel</code>, <code>pse_grounded</code>, <code>pse_pressed</code>, <code>pse_print</code>, <code>pse_time</code>. Hooks: <code>pse_cpp_ready()</code> e <code>pse_cpp_update(float dt)</code>.</p>
      <p>Bloquinhos geram Lua automaticamente. Nomes de nós precisam existir em alguma cena.</p></div>`;
  }
}
function renderBlocks(body) {
  const events = project.scripts.blocks;
  const names = allNodeNames();
  const nodeList = `<datalist id="node-names">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`;
  let h = nodeList + `<div style="margin-bottom:8px"><select id="ev-new"><option value="ready">Ao iniciar (1º quadro)</option><option value="update">A cada quadro</option></select>
    <button id="ev-add">+ Evento</button></div>`;
  events.forEach((ev, i) => {
    h += `<div class="ev"><div class="ev-head"><b>${ev.on === "ready" ? "Ao iniciar" : "A cada quadro"}</b>
      <span style="flex:1"></span><button data-evdel="${i}">✕ evento</button></div><div data-evbody="${i}" style="padding:6px"></div></div>`;
  });
  if (!events.length) h += `<div style="color:var(--dim)">Nenhum evento. Adicione um evento para começar.</div>`;
  body.innerHTML = h;
  $("#ev-add").onclick = () => { events.push({ on: $("#ev-new").value, body: [] }); save(); renderScripts(); };
  body.querySelectorAll("[data-evdel]").forEach((b) => (b.onclick = () => { events.splice(+b.dataset.evdel, 1); save(); renderScripts(); }));
  events.forEach((ev, i) => renderStmts(body.querySelector(`[data-evbody="${i}"]`), ev.body, names));
}
function renderStmts(container, list, names) {
  list.forEach((st, idx) => {
    const row = document.createElement("div");
    row.className = "blk" + (container.classList.contains("nest-wrap") ? " nest" : "");
    const opts = Object.entries(OPS).map(([k, v]) => `<option value="${k}" ${k === st.op ? "selected" : ""}>${v.label}</option>`).join("");
    let inner = `<select data-f="op">${opts}</select>`;
    const def = OPS[st.op];
    for (const f of def.fields) {
      if (f === "node") inner += `<input data-f="node" list="node-names" placeholder="nó" value="${esc(st.node || "")}">`;
      else if (f === "button") inner += `<select data-f="button">${BUTTONS.map((b) => `<option ${b === st.button ? "selected" : ""}>${b}</option>`).join("")}</select>`;
      else if (f === "text") inner += `<input class="wide" data-f="text" placeholder="texto" value="${esc(st.text || "")}">`;
      else inner += `<label style="color:var(--dim)">${f}</label><input data-f="${f}" type="number" step="any" style="width:70px" value="${st[f] ?? 0}">`;
    }
    inner += `<span style="flex:1"></span><button data-mv="-1">↑</button><button data-mv="1">↓</button><button data-rm="1">✕</button>`;
    row.innerHTML = inner;
    row.querySelectorAll("[data-f]").forEach((el) => (el.onchange = () => {
      const f = el.dataset.f;
      if (f === "op") { st.op = el.value; for (const k of Object.keys(st)) if (k !== "op") delete st[k]; save(); renderScripts(); return; }
      st[f] = el.type === "number" ? +el.value || 0 : el.value; save();
    }));
    row.querySelectorAll("[data-mv]").forEach((b) => (b.onclick = () => {
      const j = idx + +b.dataset.mv; if (j < 0 || j >= list.length) return;
      [list[idx], list[j]] = [list[j], list[idx]]; save(); renderScripts();
    }));
    row.querySelector("[data-rm]").onclick = () => { list.splice(idx, 1); save(); renderScripts(); };
    container.appendChild(row);
    if (def.branch) {
      const sub = document.createElement("div");
      sub.className = "nest-wrap";
      sub.style.marginLeft = "18px";
      container.appendChild(sub);
      st.body = st.body || [];
      renderStmts(sub, st.body, names);
      if (st.op === "if_pressed" || st.op === "if_grounded") {
        st.else = st.else || [];
        const le = document.createElement("div");
        le.className = "blk-else"; le.textContent = "senão:";
        container.appendChild(le);
        const sub2 = document.createElement("div");
        sub2.className = "nest-wrap";
        sub2.style.marginLeft = "18px";
        container.appendChild(sub2);
        renderStmts(sub2, st.else, names);
      }
    }
  });
  const addRow = document.createElement("div");
  addRow.innerHTML = `<button data-addblk="1">+ bloco</button>`;
  container.appendChild(addRow);
  addRow.querySelector("button").onclick = () => { list.push({ op: "print", text: "" }); save(); renderScripts(); };
}

const MENUS = {
  cena: [["Nova cena", newScene], ["Excluir nó selecionado", deleteNode], ["Duplicar nó", duplicateNode]],
  projeto: [["Configurações: nome do projeto", renameProject], ["Exportar projeto (.json)", exportProject], ["Importar projeto (.json)", () => $("#file-in").click()], ["Importar textura (PNG)", () => $("#img-in").click()], ["Compilar no GitHub (PSP/PS2)…", openBuild], ["Alvo: PSP (480×272)", () => out("Alvo PSP: use --target psp no CLI.")], ["Alvo: PS2 (640×448)", () => out("Alvo PS2: use --target ps2 no CLI.")]],
  depurar: [["Executar prévia", play], ["Parar prévia", stop], ["Compilar e rodar no PC (CLI: psceng run)", () => out("Use: python3 psceng/cli/psceng.py run <projeto>.json", "ok")]],
  editor: [["Restaurar projeto de exemplo", () => { project = defaultProject(); sceneName = "main"; selId = null; changed(); out("Projeto de exemplo restaurado."); }], ["Limpar saída", () => ($("#output").textContent = "")]],
  ajuda: [["Atalhos: arraste (2D: pan com botão direito; 3D: girar com esquerdo)", () => {}], ["Sobre PsEng", () => out("PsEng — engine para PSP e PS2 (protótipo).")]],
};
function renameProject() { const n = prompt("Nome do projeto:", project.name); if (n) { project.name = n; changed(); } }
function duplicateNode() {
  const n = sel(); if (!n) return;
  const c = JSON.parse(JSON.stringify(n)); c.id = "n" + Date.now().toString(36) + (uid++); c.name += " (cópia)"; c.pos = (c.pos || [0,0,0]).map((v, i) => v + (i === 0 ? 0.5 : 0));
  nodes().push(c); selId = c.id; changed();
}
function openMenu(name, anchor) {
  const dd = $("#dropdown");
  if (!dd.classList.contains("hidden") && dd.dataset.m === name) { dd.classList.add("hidden"); return; }
  dd.dataset.m = name; dd.innerHTML = "";
  for (const [label, fn] of MENUS[name]) {
    const b = document.createElement("button"); b.textContent = label;
    b.onclick = () => { dd.classList.add("hidden"); fn(); };
    dd.appendChild(b);
  }
  dd.style.left = anchor.offsetLeft + "px";
  dd.classList.remove("hidden");
}

/* ---------- viewport 2D ---------- */
const cv2 = $("#cv2d"), c2 = cv2.getContext("2d");
const cv3 = $("#cv3d"), c3 = cv3.getContext("2d");
function resize() {
  for (const c of [cv2, cv3]) { const r = c.parentElement.getBoundingClientRect(); c.width = r.width * devicePixelRatio; c.height = r.height * devicePixelRatio; }
}
function draw2() {
  if (sim) {
    const t = followTarget();
    const cam2 = nodes().find((n) => n.type === "camera2d");
    if (t && cam2 && cam2.controllable) { const w = worldOf(t); view2.x = w.p[0]; view2.y = w.p[1]; }
    view2.zoom = Math.min(cv2.width / SIM.GAME_W, cv2.height / SIM.GAME_H) / devicePixelRatio;
  }
  const W = cv2.width, H = cv2.height, s = devicePixelRatio * view2.zoom;
  c2.setTransform(1, 0, 0, 1, 0, 0);
  c2.fillStyle = scene().clearColor || "#202030"; c2.fillRect(0, 0, W, H);
  // resolução do alvo (480x272) como moldura
  const ox = W / 2 - view2.x * s, oy = H / 2 - view2.y * s;
  c2.strokeStyle = "#ffffff22"; c2.lineWidth = 1;
  for (let x = -2000; x <= 2000; x += 40) { c2.beginPath(); c2.moveTo(ox + x * s, 0); c2.lineTo(ox + x * s, H); c2.stroke(); }
  for (let y = -2000; y <= 2000; y += 40) { c2.beginPath(); c2.moveTo(0, oy + y * s); c2.lineTo(W, oy + y * s); c2.stroke(); }
  c2.strokeStyle = "#ffffff55"; c2.strokeRect(ox - 240 * s, oy - 136 * s, 480 * s, 272 * s);
  for (const n of nodes()) {
    if (n.type === "body2d") {
      const w = worldOf(n), [bw, bh] = nodeSize(n);
      c2.save(); c2.setLineDash([4, 3]); c2.strokeStyle = n.body === "dynamic" ? "#ffb347" : "#7dff9a";
      c2.strokeRect(ox + (w.p[0] - bw / 2) * s, oy + (w.p[1] - bh / 2) * s, bw * s, bh * s);
      c2.restore();
      if (n.id === selId) { c2.strokeStyle = "#ffd24a"; c2.strokeRect(ox + (w.p[0] - bw / 2) * s, oy + (w.p[1] - bh / 2) * s, bw * s, bh * s); }
      continue;
    }
    if (n.type === "tilemap2d") {
      const w = worldOf(n), im = n.texture && getImg(n.texture), ts = n.tile || 16;
      const rows = (n.map || "").split("\n").filter((r) => r.length);
      const bx = ox + w.p[0] * s, by = oy + w.p[1] * s;
      rows.forEach((row, r) => [...row].forEach((ch, c) => {
        const idx = /[0-9]/.test(ch) ? +ch : /[A-Z]/.test(ch) ? ch.charCodeAt(0) - 55 : -1;
        if (idx < 0 || !im || !im.complete || !im.naturalWidth) return;
        const cols = Math.max(1, Math.floor(im.naturalWidth / ts));
        c2.drawImage(im, (idx % cols) * ts, Math.floor(idx / cols) * ts, ts, ts, bx + c * ts * s, by + r * ts * s, ts * s, ts * s);
      }));
      if (n.id === selId) { c2.strokeStyle = "#ffd24a"; c2.strokeRect(bx, by, rows[0] ? rows[0].length * ts * s : 0, rows.length * ts * s); }
      continue;
    }
    if (n.type === "sprite2d") {
      const w = worldOf(n), [sw, sh] = nodeSize(n), im = n.texture && getImg(n.texture);
      const X = ox + w.p[0] * s, Y = oy + w.p[1] * s, ang = Math.atan2(w.R[3], w.R[0]);
      c2.save(); c2.translate(X, Y); c2.rotate(ang);
      const nf = Math.max(1, n.frames || 1);
      if (im && im.complete && im.naturalWidth) c2.drawImage(im, 0, 0, im.naturalWidth / nf, im.naturalHeight, -sw * s / 2, -sh * s / 2, sw * s, sh * s);
      else { c2.fillStyle = "#ff00ff88"; c2.fillRect(-sw * s / 2, -sh * s / 2, sw * s, sh * s); }
      c2.restore();
      if (n.id === selId) { c2.strokeStyle = "#ffd24a"; c2.lineWidth = 2; c2.strokeRect(X - sw * s / 2, Y - sh * s / 2, sw * s, sh * s); c2.lineWidth = 1; }
      continue;
    }
    if (n.type !== "rect2d") continue;
    const w = worldOf(n), hw = (n.size?.[0] || 0) / 2, hh = (n.size?.[1] || 0) / 2;
    const corners = [[-hw,-hh,0],[hw,-hh,0],[hw,hh,0],[-hw,hh,0]].map((c) => apply(w, c));
    c2.beginPath();
    corners.forEach((c, i) => { const X = ox + c[0] * s, Y = oy + c[1] * s; i ? c2.lineTo(X, Y) : c2.moveTo(X, Y); });
    c2.closePath(); c2.fillStyle = n.color || "#fff"; c2.globalAlpha = 0.85; c2.fill(); c2.globalAlpha = 1;
    if (n.id === selId) { c2.strokeStyle = "#ffd24a"; c2.lineWidth = 2; c2.stroke(); c2.lineWidth = 1; }
  }
  for (const n of nodes()) {
    if (n.type !== "camera2d") continue;
    const w = worldOf(n), X = ox + w.p[0] * s, Y = oy + w.p[1] * s;
    c2.strokeStyle = "#7fc8ff"; c2.beginPath(); c2.arc(X, Y, 8, 0, 7); c2.stroke();
    if (n.id === selId) { c2.fillStyle = "#ffd24a"; c2.fillRect(X - 3, Y - 3, 6, 6); }
  }
  if (sim) {
    // área fora da tela do jogo fica escurecida
    const fx = W / 2 - SIM.GAME_W * s / 2, fy = H / 2 - SIM.GAME_H * s / 2;
    c2.save(); c2.fillStyle = "rgba(0,0,0,0.55)";
    c2.beginPath(); c2.rect(0, 0, W, H); c2.rect(fx, fy, SIM.GAME_W * s, SIM.GAME_H * s); c2.fill("evenodd"); c2.restore();
  }
  $("#view-label").textContent = sim ? "Prévia do jogo (▶ para parar)" : "Visão 2D (pan: botão direito · zoom: roda)";
  $("#vp-info").textContent = `${sceneName} · ${nodes().length} nós · zoom ${view2.zoom.toFixed(2)}×`;
}

/* ---------- viewport 3D ---------- */
function proj3(p, cam) {
  // câmera orbital olhando para a origem
  const cy = Math.cos(orbit.pitch), sy = Math.sin(orbit.pitch);
  const eye = [orbit.dist * cy * Math.sin(orbit.yaw), orbit.dist * sy, orbit.dist * cy * Math.cos(orbit.yaw)];
  const f = norm([-eye[0], -eye[1], -eye[2]]);
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const x = dot(d, r), y = dot(d, u), z = dot(d, f);
  if (z < 0.1) return null;
  const focal = (cv3.height / 2) / Math.tan(30 * Math.PI / 180);
  return { X: cv3.width / 2 + x / z * focal, Y: cv3.height / 2 - y / z * focal, z };
}
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
const CUBE_F = [[0,1,2,3],[4,5,6,7]]; // não usado: faces abaixo
const CUBE = [[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]];
const FACES = [[4,5,6,7],[1,0,3,2],[5,1,2,6],[0,4,7,3],[7,6,2,3],[0,1,5,4]];
function hexToRgb(h) { const n = parseInt((h || "#ffffff").slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function draw3() {
  const W = cv3.width, H = cv3.height;
  c3.setTransform(1, 0, 0, 1, 0, 0);
  c3.fillStyle = scene().clearColor || "#202030"; c3.fillRect(0, 0, W, H);
  // grade do chão
  c3.strokeStyle = "#ffffff1c"; c3.lineWidth = 1;
  for (let i = -10; i <= 10; i++) {
    for (const [a, b] of [[[i,0,-10],[i,0,10]], [[-10,0,i],[10,0,i]]]) {
      const A = proj3(a), B = proj3(b);
      if (A && B) { c3.beginPath(); c3.moveTo(A.X, A.Y); c3.lineTo(B.X, B.Y); c3.stroke(); }
    }
  }
  const polys = [];
  for (const n of nodes()) {
    if (n.type !== "mesh3d") continue;
    const w = worldOf(n);
    const base = hexToRgb(n.color);
    if (n.shape === "plane") {
      const quad = [[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5]].map((v) => apply(w, v));
      polys.push({ pts: quad, col: base, z: avgZ(quad), sel: n.id === selId, fill: 0.7 });
      continue;
    }
    const v = CUBE.map((c) => apply(w, c));
    for (const f of FACES) {
      const q = f.map((i) => v[i]);
      const nrm = norm(cross([q[1][0]-q[0][0], q[1][1]-q[0][1], q[1][2]-q[0][2]], [q[2][0]-q[0][0], q[2][1]-q[0][1], q[2][2]-q[0][2]]));
      const lit = 0.45 + 0.55 * Math.abs(nrm[1] * 0.6 + nrm[2] * 0.3 + nrm[0] * 0.2);
      polys.push({ pts: q, col: base.map((c) => c * lit), z: avgZ(q), sel: n.id === selId, fill: 1 });
    }
  }
  polys.sort((a, b) => b.z - a.z);
  for (const p of polys) {
    const P = p.pts.map((q) => proj3(q)); if (P.some((x) => !x)) continue;
    c3.beginPath(); P.forEach((q, i) => (i ? c3.lineTo(q.X, q.Y) : c3.moveTo(q.X, q.Y))); c3.closePath();
    c3.fillStyle = `rgb(${p.col.map(Math.round).join(",")})`; c3.fill();
    c3.strokeStyle = p.sel ? "#ffd24a" : "#00000040"; c3.lineWidth = p.sel ? 2 : 1; c3.stroke();
  }
  // câmera 3D de cena (ícone)
  for (const n of nodes()) {
    if (n.type !== "camera3d") continue;
    const w = worldOf(n), P = proj3(w.p);
    if (P) { c3.fillStyle = n.id === selId ? "#ffd24a" : "#7fc8ff"; c3.beginPath(); c3.arc(P.X, P.Y, 6, 0, 7); c3.fill(); }
  }
  $("#view-label").textContent = "Visão 3D (girar: arraste · zoom: roda)";
  $("#vp-info").textContent = `${sceneName} · ${nodes().length} nós · perspectiva`;
}
function avgZ(q) { return q.reduce((s, p) => s + proj3(p)?.z || 0, 0) / q.length; }

/* ---------- prévia (play) ---------- */
/* ---------- prévia (▶): mesma física e câmera do runtime (pseng_core.c) ---------- */
const SIM = { GRAVITY: 1400, MAX_FALL: 720, MOVE: 170, JUMP: -480, GAME_W: 480, GAME_H: 272 };
let sim = null, rafId = 0, lastT = 0;

function bodyHalf(n) {
  const w = worldOf(n);
  const sx = Math.hypot(w.R[0], w.R[3]), sy = Math.hypot(w.R[1], w.R[4]);
  const [bw, bh] = nodeSize(n);
  return [bw * sx / 2, bh * sy / 2];
}
/* estáticos: corpos estáticos + células sólidas de tilemaps (vazio = '.' ou ' ') */
function staticBoxes() {
  const out = [];
  for (const n of nodes()) {
    if (n.type === "body2d" && n.body !== "dynamic") {
      const w = worldOf(n), [hw, hh] = bodyHalf(n);
      out.push({ x: w.p[0], y: w.p[1], hw, hh });
    } else if (n.type === "tilemap2d") {
      const w = worldOf(n), ts = n.tile || 16;
      const rows = (n.map || "").split("\n").filter((r) => r.trim() !== "");
      rows.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch === "." || ch === " ") return;
        if (!(/[0-9A-Z]/.test(ch))) return;
        out.push({ x: w.p[0] + (c + 0.5) * ts, y: w.p[1] + (r + 0.5) * ts, hw: ts / 2, hh: ts / 2 });
      }));
    }
  }
  return out;
}
const overlaps = (x, y, hw, hh, b) => Math.abs(x - b.x) < hw + b.hw - 1e-3 && Math.abs(y - b.y) < hh + b.hh - 1e-3;
function parentWorld(n) {
  const p = n.parent && byId(n.parent);
  return p ? worldOf(p).p : [0, 0, 0];
}
function stepBody(n, st, input, dt) {
  const id = n.id;
  let [vx, vy] = sim.vel[id] || [0, 0];
  const grounded = !!sim.grounded[id];
  const w = worldOf(n);
  let x = w.p[0], y = w.p[1];
  const [hw, hh] = bodyHalf(n);
  if (n.controllable) {
    vx = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * SIM.MOVE;
    if (input.jump && grounded) vy = SIM.JUMP;
  } else vx = 0;
  vy += SIM.GRAVITY * dt;
  if (vy > SIM.MAX_FALL) vy = SIM.MAX_FALL;
  x += vx * dt;
  for (const b of st) if (overlaps(x, y, hw, hh, b)) {
    if (vx > 0) x = b.x - b.hw - hw; else if (vx < 0) x = b.x + b.hw + hw;
    vx = 0;
  }
  y += vy * dt;
  let ground = false;
  for (const b of st) if (overlaps(x, y, hw, hh, b)) {
    if (vy >= 0) { y = b.y - b.hh - hh; ground = true; } else y = b.y + b.hh + hh;
    vy = 0;
  }
  if (!ground && vy >= 0) {
    for (const b of st) if (Math.abs((y + hh) - (b.y - b.hh)) < 1 && Math.abs(x - b.x) < hw + b.hw - 1e-3) { ground = true; break; }
  }
  sim.vel[id] = [vx, vy];
  sim.grounded[id] = ground;
  const pw = parentWorld(n);
  n.pos[0] = x - pw[0]; n.pos[1] = y - pw[1];
}
function simStep(dt) {
  const input = {
    left: keys.has("ArrowLeft") || keys.has("a"), right: keys.has("ArrowRight") || keys.has("d"),
    up: keys.has("ArrowUp") || keys.has("w"), down: keys.has("ArrowDown") || keys.has("s"),
    jump: keys.has(" ") || keys.has("z"),
  };
  const st = staticBoxes();
  for (const n of nodes()) {
    if (n.type === "body2d" && n.body === "dynamic") stepBody(n, st, input, dt);
    else if (n.controllable && n.type === "mesh3d") {
      const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0), dz = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      n.pos[0] += dx * 3 * dt; n.pos[2] += dz * 3 * dt;
    } else if (n.controllable && (n.type === "sprite2d" || n.type === "rect2d")) {
      const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0), dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      n.pos[0] += dx * 120 * dt; n.pos[1] += dy * 120 * dt;
    }
  }
}
function followTarget() {
  return nodes().find((n) => n.controllable && (n.type === "sprite2d" || n.type === "rect2d" || n.type === "body2d")) || null;
}
function play() {
  if (playing) return;
  const warn = missingFileAssets();
  if (warn.length) out(`Textura(s) sem dados: ${warn.join(", ")}. Importe o PNG de novo (Projeto → Importar textura).`, "err");
  sim = { snap: nodes().map((n) => ({ id: n.id, pos: [...(n.pos || [0, 0, 0])] })), vel: {}, grounded: {}, frames: 0 };
  playing = true; setMode("2d");
  $("#btn-play").classList.add("active");
  out("Prévia: setas/WASD andam · Espaço ou Z pula · a tela mostra exatamente a área do jogo (480×272).", "ok");
  lastT = performance.now();
  const step = (t) => {
    if (!playing) return;
    const dt = Math.min(1 / 30, Math.max(0, (t - lastT) / 1000)); lastT = t;
    simStep(dt); sim.frames++;
    draw2();
    rafId = requestAnimationFrame(step);
  };
  rafId = requestAnimationFrame(step);
}
function stop() {
  if (!playing) return;
  playing = false; cancelAnimationFrame(rafId);
  if (sim) for (const sn of sim.snap) { const n = byId(sn.id); if (n) n.pos = sn.pos; }
  sim = null;
  $("#btn-play").classList.remove("active");
  save(); out("Prévia parada. Posições restauradas."); renderAll();
}
function missingFileAssets() {
  return Object.entries(project.assets || {}).filter(([, ref]) => !String(ref).startsWith("data:")).map(([k]) => k);
}

/* ---------- render ---------- */
function renderAll(full = true) {
  if (full) { renderTree(); renderFS(); renderInspector(); $("#tab-name").textContent = sceneName; }
  if (mode === "2d") draw2(); else draw3();
}

function setMode(m) {
  mode = m;
  $("#btn-2d").classList.toggle("active", m === "2d");
  $("#btn-3d").classList.toggle("active", m === "3d");
  cv2.classList.toggle("hidden", m !== "2d");
  cv3.classList.toggle("hidden", m !== "3d");
  renderAll(false);
}

/* ---------- eventos ---------- */
let drag = null;
cv2.addEventListener("contextmenu", (e) => e.preventDefault());
cv2.addEventListener("mousedown", (e) => {
  const r = cv2.getBoundingClientRect(), s = devicePixelRatio * view2.zoom;
  if (e.button === 2 || e.button === 1) { drag = { type: "pan", x: e.clientX, y: e.clientY, vx: view2.x, vy: view2.y }; return; }
  const mx = (e.clientX - r.left) * devicePixelRatio, my = (e.clientY - r.top) * devicePixelRatio;
  const wx = (mx - cv2.width / 2) / s + view2.x, wy = (my - cv2.height / 2) / s + view2.y;
  let hit = null;
  for (const n of nodes()) {
    if (n.type !== "rect2d" && n.type !== "sprite2d" && n.type !== "body2d") continue;
    const w = worldOf(n), [bw, bh] = nodeSize(n), hw = bw / 2, hh = bh / 2;
    const lx = wx - w.p[0], ly = wy - w.p[1];
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) hit = n;
  }
  selId = hit ? hit.id : null;
  if (hit) drag = { type: "move", node: hit, sx: wx, sy: wy, px: hit.pos[0], py: hit.pos[1] };
  renderAll();
});
window.addEventListener("mousemove", (e) => {
  if (!drag) return;
  if (drag.type === "pan") {
    view2.x = drag.vx - (e.clientX - drag.x) / view2.zoom; view2.y = drag.vy - (e.clientY - drag.y) / view2.zoom; draw2();
  } else if (drag.type === "move") {
    const r = cv2.getBoundingClientRect(), s = devicePixelRatio * view2.zoom;
    const wx = ((e.clientX - r.left) * devicePixelRatio - cv2.width / 2) / s + view2.x;
    const wy = ((e.clientY - r.top) * devicePixelRatio - cv2.height / 2) / s + view2.y;
    drag.node.pos[0] = Math.round(drag.px + wx - drag.sx); drag.node.pos[1] = Math.round(drag.py + wy - drag.sy);
    renderInspector(); draw2();
  } else if (drag.type === "orbit") {
    orbit.yaw -= (e.clientX - drag.x) * 0.01; orbit.pitch = Math.max(-1.4, Math.min(1.4, orbit.pitch + (e.clientY - drag.y) * 0.01));
    drag.x = e.clientX; drag.y = e.clientY; draw3();
  }
});
window.addEventListener("mouseup", () => { if (drag && drag.type === "move") save(); drag = null; });
cv2.addEventListener("wheel", (e) => { e.preventDefault(); view2.zoom = Math.max(0.2, Math.min(6, view2.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); draw2(); }, { passive: false });
cv3.addEventListener("mousedown", (e) => { drag = { type: "orbit", x: e.clientX, y: e.clientY }; });
cv3.addEventListener("wheel", (e) => { e.preventDefault(); orbit.dist = Math.max(2, Math.min(60, orbit.dist * (e.deltaY < 0 ? 0.9 : 1.1))); draw3(); }, { passive: false });
window.addEventListener("keydown", (e) => { if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return; keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); if (e.key === "Delete") deleteNode(); });
window.addEventListener("keyup", (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
document.querySelectorAll("[data-menu]").forEach((b) => b.addEventListener("click", () => openMenu(b.dataset.menu, b)));
document.addEventListener("click", (e) => { if (!e.target.closest("#dropdown,[data-menu]")) $("#dropdown").classList.add("hidden"); });
$("#btn-2d").onclick = () => setMode("2d");
$("#btn-3d").onclick = () => setMode("3d");
$("#btn-script").onclick = openScripts;
$("#script-close").onclick = closeScripts;
document.querySelectorAll("[data-stab]").forEach((b) => (b.onclick = () => { scriptTab = b.dataset.stab; renderScripts(); }));
$("#btn-lib").onclick = () => out("Biblioteca de ativos: em breve.", "err");
$("#btn-play").onclick = play;
$("#btn-stop").onclick = stop;
$("#btn-add").onclick = addNode;
$("#btn-del").onclick = deleteNode;
$("#file-in").onchange = (e) => e.target.files[0] && importProject(e.target.files[0]);
$("#img-in").onchange = (e) => { if (e.target.files[0]) importTexture(e.target.files[0]); e.target.value = ""; };
const addSel = $("#add-type");
for (const [k, v] of Object.entries(NODE_TYPES)) addSel.insertAdjacentHTML("beforeend", `<option value="${k}">${v.label}</option>`);
window.addEventListener("resize", () => { resize(); renderAll(false); });

project = load();
ensureScripts();
/* acesso de depuração (console): window.psceng.project, window.psceng.sim */
window.psceng = { get project() { return project; }, get sim() { return sim; } };
sceneName = project.mainScene in project.scenes ? project.mainScene : Object.keys(project.scenes)[0];
resize();
out("PsEng editor pronto. Projeto: " + project.name);
setMode("2d");
renderAll();
/* ---- Compilar no GitHub (ver build.js) ---- */
function openBuild() {
  const B = window.PsEngBuild;
  $("#build-repo").value = localStorage.getItem(B.LS_REPO) || "stumbledayoh-max/ps1_emulator";
  $("#build-ref").value = localStorage.getItem(B.LS_REF) || "main";
  $("#build-token").value = localStorage.getItem(B.LS_TOKEN) || "";
  $("#build-status").textContent = "pronto para compilar";
  $("#build-link").innerHTML = "";
  $("#build-modal").classList.remove("hidden");
}
$("#build-close").onclick = () => $("#build-modal").classList.add("hidden");
$("#build-go").onclick = async () => {
  const B = window.PsEngBuild;
  const token = $("#build-token").value.trim();
  const repo = $("#build-repo").value.trim();
  const ref = $("#build-ref").value.trim() || "main";
  const alvo = $("#build-alvo").value;
  localStorage.setItem(B.LS_TOKEN, token); localStorage.setItem(B.LS_REPO, repo); localStorage.setItem(B.LS_REF, ref);
  const st = $("#build-status"), link = $("#build-link");
  link.innerHTML = "";
  try {
    st.textContent = "enviando projeto...";
    const { buildId, runsUrl } = await B.dispatchBuild({ project, alvo, token, repo, ref });
    st.textContent = `build ${buildId} enviado. Aguardando o GitHub iniciar o run...`;
    const run = await B.watchBuild({ buildId, token, repo, onUpdate: (r) => {
      st.textContent = `build ${buildId}: ${r.status}${r.conclusion ? " → " + r.conclusion : ""}`;
    } });
    if (run.conclusion === "success") {
      st.textContent = `build ${buildId} concluído. O binário está em Artifacts do run.`;
      link.innerHTML = `<a href="${run.html_url}" target="_blank" rel="noopener">Abrir o run e baixar ${alvo === "psp" ? "EBOOT.PBP" : "o ELF"}</a>`;
    } else {
      st.textContent = `build ${buildId} falhou (${run.conclusion}). Veja o log do run para o erro do compilador.`;
      link.innerHTML = `<a href="${run.html_url}" target="_blank" rel="noopener">Abrir o run com o erro</a>`;
    }
  } catch (e) {
    st.textContent = "erro: " + e.message;
  }
};
})();

