/* ============================================================
   Gorilla Groove — versão HTML (Three.js)
   Menu bonito, sistema de ID, nome, personalização (nome+cor),
   2 analógicos para os braços, locomoção de gorila e salas
   online de até 10 jogadores (simuladas com bots na web;
   no Godot o online é real via ENet).
   Desenvolvedor: FillDrez
   ============================================================ */
'use strict';

/* ---------- Perfil / Save (sistema de ID + nome + cor) ---------- */
const SAVE_KEY = 'gorilla_groove_save_v1';
const COLOR_PRESETS = [
  { name: 'Preto Clássico', css: '#17171b' },
  { name: 'Roxo Neon',      css: '#961edc' },
  { name: 'Verde Selva',    css: '#218c40' },
  { name: 'Vermelho Lava',  css: '#bf261e' },
  { name: 'Azul Oceano',    css: '#1a59cc' },
  { name: 'Rosa Chiclete',  css: '#f273a6' },
  { name: 'Dourado Rei',    css: '#e6b326' },
  { name: 'Branco Neve',    css: '#ebebef' },
];
const BOT_NAMES = ['BananaKing','Selva99','GorilaPro','MicoLouco','ReiDaSelva','PulaPula','UgaUga','MacacoMaluco','ZéGorila'];

function genId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return 'GG-' + code;
}
function loadProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (p && p.id) return p;
  } catch (e) { /* save corrompido: cria novo */ }
  return { id: genId(), name: 'Gorila', color: COLOR_PRESETS[0].css, hat: '', bananas: 0, matches: 0 };
}
let profile = loadProfile();
function saveProfile() { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); }
saveProfile();

const $ = (id) => document.getElementById(id);

/* ---------- Menu ---------- */
function refreshMenu() {
  $('player-id').textContent = 'ID: ' + profile.id;
  $('preview-name').textContent = profile.name;
  $('gorilla-preview').style.background = profile.color;
  $('name-input').value = profile.name;
  $('total-bananas').textContent = profile.bananas;
  document.querySelectorAll('.color-dot').forEach(d => {
    d.classList.toggle('selected', d.dataset.color === profile.color);
  });
}

function buildColorGrid() {
  const grid = $('color-grid');
  COLOR_PRESETS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'color-dot';
    b.style.background = c.css;
    b.title = c.name;
    b.dataset.color = c.css;
    b.addEventListener('click', () => { profile.color = c.css; saveProfile(); refreshMenu(); });
    grid.appendChild(b);
  });
}

$('save-name').addEventListener('click', () => {
  let n = $('name-input').value.trim() || 'Gorila';
  profile.name = n.slice(0, 12);
  saveProfile(); refreshMenu();
});
$('name-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('save-name').click(); });
$('copy-id').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(profile.id); toast('📋 ID copiado: ' + profile.id); }
  catch (e) { toast('ID: ' + profile.id); }
});
$('new-id').addEventListener('click', () => { profile.id = genId(); saveProfile(); refreshMenu(); toast('🔄 Novo ID gerado!'); });
$('btn-help').addEventListener('click', () => $('help-modal').classList.remove('hidden'));
$('close-help').addEventListener('click', () => $('help-modal').classList.add('hidden'));
$('help-modal').addEventListener('click', (e) => { if (e.target === $('help-modal')) $('help-modal').classList.add('hidden'); });

/* ---------- Salas online (simuladas na web — no Godot é ENet real) ---------- */
let rooms = [
  { name: 'Selva Central', players: 7, map: 'cidade' },
  { name: 'Bananas 🍌', players: 4, map: 'praia' },
  { name: 'Rei Gorila', players: 9, map: 'canion' },
  { name: 'Uga Uga', players: 2, map: 'cidade' },
];
function renderRooms() {
  const list = $('room-list');
  list.innerHTML = '';
  rooms.forEach((r, i) => {
    const full = r.players >= 10;
    const div = document.createElement('div');
    div.className = 'room-item' + (full ? ' full' : '');
    div.innerHTML = `<span>🦍 <b>${r.name}</b> <small>(${r.map})</small></span>
      <span><span class="slots">${r.players}/10</span>
      <button class="mini-btn" ${full ? 'disabled' : ''}>${full ? 'Cheia' : 'Entrar'}</button></span>`;
    const btn = div.querySelector('button');
    if (!full) btn.addEventListener('click', () => joinRoom(r));
    list.appendChild(div);
  });
}
$('btn-online').addEventListener('click', () => {
  $('online-panel').classList.toggle('hidden');
  renderRooms();
});
$('create-room').addEventListener('click', () => {
  const name = $('room-name').value.trim() || 'Sala do Gorila';
  const room = { name, players: 1, map: $('map-select').value };
  rooms.unshift(room);
  joinRoom(room);
});
function joinRoom(room) {
  $('online-status').textContent = 'Entrando em "' + room.name + '"... 🦍';
  setTimeout(() => startGame(true, room), 500);
}
$('btn-offline').addEventListener('click', () => startGame(false, null));

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2200);
}

/* ============================================================
   JOGO 3D (Three.js) — gorila com IK de 2 ossos + 2 analógicos
   ============================================================ */
let renderer, scene, camera, clock;
let player, playerParts, velocity, handTargets, handTouching;
let bananas = [], bots = [], botTimer = null, rafId = null;
let onlineMode = false, currentRoom = null, playerNames = [];
let sticks = [new THREE.Vector2(0, 0), new THREE.Vector2(0, 0)];
let keys = {};
let camYaw = 0;

const GRAVITY = 22, PUSH_FORCE = 13, ARENA = 38;

function mat(color, rough = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 });
}
function sphere(r, material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), material);
  return m;
}
function segment(r, len, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 12), material);
  return m;
}

/* ----- Loader OBJ mínimo (malhas originais extraídas dos .gtmap/.hat) ----- */
function parseOBJ(text) {
  const pos = [], norm = [], idx = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/);
      pos.push(parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3]));
    } else if (line.startsWith('vn ')) {
      const p = line.split(/\s+/);
      norm.push(parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3]));
    } else if (line.startsWith('f ')) {
      const parts = line.split(/\s+/).slice(1);
      for (let j = 1; j < parts.length - 1; j++) {
        [parts[0], parts[j], parts[j + 1]].forEach(v => {
          idx.push(parseInt(v.split('/')[0], 10) - 1);
        });
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (norm.length === pos.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  else geo.computeVertexNormals();
  geo.setIndex(idx);
  return geo;
}

async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function fetchText(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

/* Carrega um pacote original (mapa ou chapéu): manifest.json + .obj */
async function loadOriginalPackage(baseUrl) {
  const manifest = await fetchJSON(baseUrl + '/manifest.json');
  const group = new THREE.Group();
  const objs = manifest.objects || [];
  let minY = Infinity;
  objs.forEach(o => { minY = Math.min(minY, (o.position || [0, 0, 0])[1]); });
  if (!isFinite(minY)) minY = 0;
  const cache = {};
  for (const o of objs) {
    if (!o.mesh_file) continue;
    try {
      if (!cache[o.mesh_file]) cache[o.mesh_file] = parseOBJ(await fetchText(baseUrl + '/' + o.mesh_file));
      const mesh = new THREE.Mesh(cache[o.mesh_file], mat(0xbfb8ad, 0.9));
      const p = o.position || [0, 0, 0], r = o.rotation_deg || [0, 0, 0], s = o.scale || [1, 1, 1];
      mesh.position.set(p[0], p[1] - minY, -p[2]); // Unity -> Three (espelha Z)
      mesh.rotation.set(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(-r[1]), THREE.MathUtils.degToRad(r[2]));
      mesh.scale.set(s[0], s[1], s[2]);
      group.add(mesh);
    } catch (e) { console.warn('falha ao carregar', o.mesh_file, e); }
  }
  return group;
}

/* Chapéu original no gorila (carrega assíncrono e anexa na cabeça) */
async function attachHat(gorilla, hatName) {
  if (!hatName) return;
  try {
    const hat = await loadOriginalPackage('hats/' + hatName);
    // O chapéu original extraído tem escala Unity (muito grande).
    // O BB8 tem scale [25,25,25] no manifest, mas o .obj já está em unidades Unity.
    // Ajusta para caber na cabeça do gorila (escala ~0.35, posição ~2.02)
    hat.scale.setScalar(0.35);
    hat.position.set(0, 2.02, 0);
    gorilla.add(hat);
  } catch (e) { console.warn('chapéu não carregou:', hatName, e); }
}

/* ----- Fábrica de gorila (corpo + braços com IK) ----- */
function makeGorilla(colorCss) {
  const g = new THREE.Group();
  const bodyMat = mat(new THREE.Color(colorCss));
  const faceMat = mat(0xcdc6be);

  const torso = sphere(0.42, bodyMat); torso.scale.set(1, 1.15, 0.85); torso.position.y = 1.05; g.add(torso);
  const belly = sphere(0.30, faceMat); belly.scale.set(0.9, 1, 0.55); belly.position.set(0, 0.98, 0.22); g.add(belly);
  const head = sphere(0.34, bodyMat); head.position.y = 1.72; g.add(head);
  const face = sphere(0.24, faceMat); face.scale.set(1, 1.15, 0.55); face.position.set(0, 1.68, 0.20); g.add(face);
  [-1, 1].forEach(sx => {
    const eye = sphere(0.075, mat(0xffffff, 0.3)); eye.position.set(sx * 0.11, 1.78, 0.36); g.add(eye);
    const pupil = sphere(0.038, mat(0x0a0a0c, 0.3)); pupil.position.set(sx * 0.11, 1.78, 0.42); g.add(pupil);
    const ear = sphere(0.10, bodyMat); ear.position.set(sx * 0.34, 1.74, 0); g.add(ear);
    const leg = segment(0.13, 0.55, bodyMat); leg.position.set(sx * 0.20, 0.42, 0.05); leg.rotation.z = sx * 0.18; g.add(leg);
    const foot = sphere(0.11, faceMat); foot.scale.set(1, 0.6, 1.4); foot.position.set(sx * 0.22, 0.16, 0.16); g.add(foot);
  });

  const arms = [];
  [-1, 1].forEach(sx => {
    const shoulder = new THREE.Vector3(sx * 0.38, 1.38, 0);
    const upper = segment(0.11, 0.55, bodyMat); g.add(upper);
    const fore = segment(0.09, 0.55, bodyMat); g.add(fore);
    const hand = sphere(0.13, bodyMat); g.add(hand);
    arms.push({ shoulder, upper, fore, hand });
  });
  g.userData.arms = arms;
  return g;
}

/* IK analítico de 2 ossos (ombro -> cotovelo -> mão), igual ao Godot */
function solveArm(gorilla, side, handWorld) {
  const arm = gorilla.userData.arms[side];
  const shoulderWorld = gorilla.localToWorld(arm.shoulder.clone());
  const L1 = 0.55, L2 = 0.55;
  const toTarget = handWorld.clone().sub(shoulderWorld);
  let dist = THREE.MathUtils.clamp(toTarget.length(), 0.2, L1 + L2 - 0.02);
  const dir = toTarget.length() > 0.001 ? toTarget.clone().normalize() : new THREE.Vector3(0, -1, 0);
  const cosA = THREE.MathUtils.clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
  const ang = Math.acos(cosA);
  const pole = new THREE.Vector3(0, -1, -0.35).normalize();
  let axis = new THREE.Vector3().crossVectors(dir, pole);
  if (axis.length() < 0.01) axis.set(1, 0, 0);
  axis.normalize();
  const upperDir = dir.clone().applyAxisAngle(axis, ang);
  const elbowWorld = shoulderWorld.clone().add(upperDir.clone().multiplyScalar(L1));
  placeSegment(arm.upper, shoulderWorld, elbowWorld);
  placeSegment(arm.fore, elbowWorld, handWorld);
  arm.hand.position.copy(gorilla.worldToLocal(handWorld.clone()));
}
function placeSegment(mesh, fromWorld, toWorld) {
  const mid = fromWorld.clone().add(toWorld).multiplyScalar(0.5);
  mesh.position.copy(mid); // segmentos são filhos do gorila: posição local = média local
  // Converte para o espaço local do gorila
  const parent = mesh.parent;
  const localMid = parent.worldToLocal(mid.clone());
  mesh.position.copy(localMid);
  const dirWorld = toWorld.clone().sub(fromWorld).normalize();
  const dirLocal = dirWorld.clone().transformDirection(parent.matrixWorld.clone().invert()).normalize();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirLocal);
}

/* ----- Mapas ORIGINAIS (extraídos dos .gtmap) com fallback procedural ----- */
async function buildMap(name) {
  // 1) Tenta o mapa original (malhas .obj + manifest.json)
  if (ORIGINAL_MAPS[name]) {
    try {
      const original = await loadOriginalPackage('maps/original/' + name);
      scene.add(original);
      scene.background = new THREE.Color(0x87b5d6);
      scene.fog = new THREE.Fog(0x87b5d6, 40, 110);
      spawnBananas();
      return;
    } catch (e) {
      console.warn('mapa original falhou, usando procedural:', e);
    }
  }
  // 2) Fallback procedural
  buildProceduralMap(name);
}

function spawnBananas() {
  bananas = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.06, 8, 14, Math.PI * 1.2), mat(0xffd926, 0.5));
    b.position.set(rnd(-20, 20), 0.5, rnd(-20, 20));
    b.rotation.set(1.2, 0, 0.3);
    scene.add(b); bananas.push(b);
  }
}

function buildProceduralMap(name) {
  const world = new THREE.Group();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const box = (w, h, d, x, y, z, color) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y, z); world.add(m); return m;
  };
  const tree = (x, z) => {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 8), mat(0x59381f));
    trunk.position.set(x, 0.8, z); world.add(trunk);
    const leaves = sphere(0.9, mat(0x217336)); leaves.scale.y = 1.2; leaves.position.set(x, 2.1, z); world.add(leaves);
  };
  const ground = (color) => {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat(color));
    g.rotation.x = -Math.PI / 2; world.add(g);
  };
  const skyColors = { cidade: 0x5a8fc0, canion: 0x87b5d6, praia: 0x6ec3e8 };

  if (name === 'cidade') {
    ground(0x52525a);
    const palette = [0x8c8c96, 0x99806b, 0x7385a3, 0x947066];
    for (let i = 0; i < 14; i++) {
      const x = rnd(-34, 34), z = rnd(-34, 34);
      if (Math.hypot(x, z) < 10) continue;
      const h = rnd(4, 12);
      box(5, h, 5, x, h / 2, z, palette[i % palette.length]);
    }
    for (let i = 0; i < 10; i++) tree(rnd(-36, 36), rnd(-36, 36));
  } else if (name === 'canion') {
    ground(0xb88452);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(10, 9, 6, Math.cos(a) * 38, 4, Math.sin(a) * 38, 0xa66b42);
    }
    for (let i = 0; i < 8; i++) {
      const r = sphere(rnd(0.8, 1.8), mat(0x94603d));
      r.position.set(rnd(-30, 30), 0.4, rnd(-30, 30)); world.add(r);
    }
  } else { // praia
    ground(0xe6d194);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(90, 26), mat(0x2673bf, 0.3));
    sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.05, -52); world.add(sea);
    for (let i = 0; i < 8; i++) tree(rnd(-34, 34), rnd(8, 34));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), mat(0xd9d9d9));
    pole.position.set(6, 1.2, 14); world.add(pole);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 1.6, 0.5, 12), mat(0xe64d4d));
    top.position.set(6, 2.5, 14); world.add(top);
  }

  // Bananas coletáveis
  bananas = [];
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.06, 8, 14, Math.PI * 1.2), mat(0xffd926, 0.5));
    b.position.set(rnd(-30, 30), 0.5, rnd(-30, 30));
    b.rotation.set(1.2, 0, 0.3);
    world.add(b); bananas.push(b);
  }
  scene.add(world);
  scene.background = new THREE.Color(skyColors[name] || 0x5a8fc0);
  scene.fog = new THREE.Fog(skyColors[name] || 0x5a8fc0, 40, 110);
}

/* ----- Analógicos (toque + mouse) ----- */
function setupJoystick(el, side) {
  if (el.dataset.bound) return; // evita listeners duplicados ao reentrar no jogo
  el.dataset.bound = '1';
  const knob = el.querySelector('.joy-knob');
  let activeId = null;
  const R = 44;
  function update(e) {
    const rect = el.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = dx / len * R; dy = dy / len * R; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    sticks[side].set(dx / R, dy / R);
  }
  el.addEventListener('pointerdown', (e) => { activeId = e.pointerId; el.setPointerCapture(activeId); update(e); e.preventDefault(); });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === activeId) update(e); });
  const end = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null; sticks[side].set(0, 0);
    knob.style.transform = 'translate(0px, 0px)';
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}
window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

function keyboardStick(side) {
  const v = new THREE.Vector2(0, 0);
  if (side === 0) {
    if (keys['a']) v.x -= 1; if (keys['d']) v.x += 1;
    if (keys['w']) v.y -= 1; if (keys['s']) v.y += 1;
  } else {
    if (keys['arrowleft']) v.x -= 1; if (keys['arrowright']) v.x += 1;
    if (keys['arrowup']) v.y -= 1; if (keys['arrowdown']) v.y += 1;
  }
  return v;
}

/* ----- Início / fim da partida ----- */
function startGame(online, room) {
  if (typeof THREE === 'undefined') { toast('⚠️ Three.js não carregou. Verifique a internet.'); return; }
  onlineMode = online; currentRoom = room;
  profile.matches++; saveProfile();
  $('menu').classList.add('hidden');
  $('game-screen').classList.remove('hidden');

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  $('game-canvas-wrap').appendChild(renderer.domElement);

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 300);
  clock = new THREE.Clock();

  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x3a5a3a, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(20, 30, 10); scene.add(sun);

  const mapName = online && room ? room.map : $('map-select').value;
  buildMap(mapName);

  player = makeGorilla(profile.color);
  player.position.set(0, 0.5, 0);
  scene.add(player);
  attachHat(player, profile.hat); // chapéu original do Gorilla Tag 🎩
  playerParts = player;
  velocity = new THREE.Vector3(0, 0, 0);
  handTargets = [new THREE.Vector3(), new THREE.Vector3()];
  handTouching = [false, false];

  // Bots (offline: 3; online: enchem a sala até 10)
  bots = []; playerNames = [profile.name];
  const botCount = online ? Math.min((room ? room.players : 5) - 1, 9) : 3;
  const botColors = ['#961edc', '#218c40', '#bf261e', '#1a59cc', '#f273a6', '#e6b326', '#ebebef', '#17171b', '#ff8c1a'];
  for (let i = 0; i < botCount; i++) {
    const b = makeGorilla(botColors[i % botColors.length]);
    b.position.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
    b.userData.target = b.position.clone();
    b.userData.name = BOT_NAMES[i % BOT_NAMES.length];
    scene.add(b); bots.push(b); playerNames.push(b.userData.name);
  }
  updatePlayerList();
  $('hud-info').textContent = (online ? '🌐 ' + (room ? room.name : 'Online') : '🎮 Treino') + ' • ' + mapName + ' • ' + profile.name;
  $('hud-bananas').textContent = '🍌 ' + profile.bananas;
  $('hud-players').textContent = '👥 ' + playerNames.length + '/10';
  $('player-list').classList.toggle('hidden', !online);

  setupJoystick($('joy-left'), 0);
  setupJoystick($('joy-right'), 1);

  // Online: bots entram aos poucos até lotar a sala (10)
  clearInterval(botTimer);
  if (online) {
    botTimer = setInterval(() => {
      if (playerNames.length >= 10 || bots.length >= 9) { clearInterval(botTimer); return; }
      const b = makeGorilla(botColors[bots.length % botColors.length]);
      b.position.set((Math.random() - 0.5) * 40, 0, (Math.random() - 0.5) * 40);
      b.userData.target = b.position.clone();
      b.userData.name = BOT_NAMES[bots.length % BOT_NAMES.length];
      scene.add(b); bots.push(b); playerNames.push(b.userData.name);
      $('hud-players').textContent = '👥 ' + playerNames.length + '/10';
      updatePlayerList();
      toast('🦍 ' + b.userData.name + ' entrou na sala!');
    }, 3500);
  }

  window.addEventListener('resize', onResize);
  animate();
  toast(online ? '🌐 Bem-vindo à sala! Empurre o chão com as mãos!' : '🎮 Empurre o chão com as mãos para se mover!');
}

function updatePlayerList() {
  const el = $('player-list');
  el.innerHTML = '<h4>👥 Jogadores na sala</h4>' + playerNames.map((n, i) =>
    `<div class="pl"><span class="dot" style="background:${i === 0 ? profile.color : '#961edc'}"></span>${n}
     <span class="ping">${i === 0 ? 'você' : (18 + Math.floor(Math.random() * 60)) + 'ms'}</span></div>`).join('');
}

function onResize() {
  if (!renderer) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}

$('hud-back').addEventListener('click', () => {
  cancelAnimationFrame(rafId);
  clearInterval(botTimer);
  window.removeEventListener('resize', onResize);
  if (renderer) { renderer.dispose(); renderer.domElement.remove(); renderer = null; }
  $('game-screen').classList.add('hidden');
  $('menu').classList.remove('hidden');
  refreshMenu();
});

/* ----- Loop principal: física da locomoção + IK + câmera ----- */
function animate() {
  rafId = requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 1) Alvos das mãos a partir dos analógicos (+ teclado)
  for (let side = 0; side < 2; side++) {
    let stick = sticks[side].clone();
    if (stick.length() < 0.05) stick = keyboardStick(side);
    const baseX = side === 0 ? -0.55 : 0.55;
    const local = new THREE.Vector3(
      baseX + stick.x * 0.55,
      THREE.MathUtils.clamp(0.9 - stick.y * 0.85, 0.05, 1.9),
      0.55 + stick.y * 0.35
    );
    handTargets[side] = player.localToWorld(local.clone());

    // 2) IK dos braços
    solveArm(player, side, handTargets[side]);

    // 3) Contato com o chão -> impulso (locomoção estilo Gorilla Tag)
    const touching = handTargets[side].y <= 0.12;
    if (touching && !handTouching[side]) {
      const push = player.position.clone().sub(handTargets[side]); push.y = 0;
      if (push.length() < 0.05) push.set(0, 0, -1);
      push.normalize();
      const strength = THREE.MathUtils.clamp(-stick.y + 0.4, 0.2, 1.2);
      velocity.add(push.multiplyScalar(PUSH_FORCE * strength * 0.55));
      velocity.y += 3.5 * strength;
    }
    handTouching[side] = touching;
  }

  // 4) Gravidade + movimento
  if (player.position.y > 0.01 || velocity.y > 0) velocity.y -= GRAVITY * dt;
  player.position.add(velocity.clone().multiplyScalar(dt));
  if (player.position.y <= 0) { player.position.y = 0; if (velocity.y < 0) velocity.y = 0; }
  // Atrito leve no chão
  if (player.position.y <= 0.01) { velocity.x *= 0.92; velocity.z *= 0.92; }
  player.position.x = THREE.MathUtils.clamp(player.position.x, -ARENA, ARENA);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -ARENA, ARENA);

  // 5) Bananas
  bananas.forEach(b => {
    b.rotation.y += dt * 2;
    if (b.visible && b.position.distanceTo(player.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.3) {
      b.visible = false;
      profile.bananas++; saveProfile();
      $('hud-bananas').textContent = '🍌 ' + profile.bananas;
      toast('🍌 +1 banana!');
    }
  });

  // 6) Bots vagando + braços balançando
  bots.forEach((b, i) => {
    const target = b.userData.target;
    const dir = target.clone().sub(b.position); dir.y = 0;
    if (dir.length() < 1) {
      b.userData.target = new THREE.Vector3((Math.random() - 0.5) * 50, 0, (Math.random() - 0.5) * 50);
    } else {
      b.position.add(dir.normalize().multiplyScalar(2.2 * dt));
      b.rotation.y = Math.atan2(dir.x, dir.z);
    }
    solveArm(b, 0, b.position.clone().add(new THREE.Vector3(-0.5, 0.4 + Math.sin(t * 3 + i) * 0.2, 0.4)));
    solveArm(b, 1, b.position.clone().add(new THREE.Vector3(0.5, 0.4 + Math.cos(t * 3 + i) * 0.2, 0.4)));
  });

  // 7) Câmera de terceira pessoa seguindo o jogador
  const camTarget = player.position.clone().add(new THREE.Vector3(0, 2.6, 4.2));
  camera.position.lerp(camTarget, 1 - Math.pow(0.001, dt));
  camera.lookAt(player.position.clone().add(new THREE.Vector3(0, 1.2, 0)));

  renderer.render(scene, camera);
}

refreshMenu();
buildColorGrid();
refreshMenu();
