/* ============================================================
   Gorilla Groove — versão HTML (Three.js)
   Menu bonito, sistema de ID, nome, personalização (nome+cor+chapéu),
   2 analógicos para os braços, locomoção de gorila e salas
   online de até 10 jogadores (simuladas com bots na web;
   no Godot o online é real via ENet).
   Desenvolvedor: FillDrez
   ============================================================ */
'use strict';

/* ---------- Perfil / Save (sistema de ID + nome + cor + chapéu) ---------- */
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
/* Chapéus originais (GitHub) */
const ORIGINAL_HATS = ['BB8','Hard_Hat','Crown','Party_Hat','Halo','Leaf','Devil_Horns','Demon_Horns','Toilet_Paper','Boba_Fett_Helmet','Crusader','Master_Chief_Helmet','Old_Diver','Oni_Mask','Plague_Doctor_Mask','Thor_Helmet','WW2_Helmet','Alex','Steve','Herobrine','AfterDark','FilzSkin','SquidosSkin'];
/* Mapas originais (GitHub) */
const ORIGINAL_MAPS = { lowpoly: 'LowPolyMap', littletown: 'LittleTown', basic_map: 'Basic Map' };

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

/* ---------- DOM / UI ---------- */
const $ = (id) => document.getElementById(id);
const menuScreen = $('menu');
const gameScreen = $('game-screen');
const helpModal = $('help-modal');
const toastEl = $('toast');

function showToast(msg, color = '#218c40') {
  toastEl.textContent = msg;
  toastEl.style.background = color;
  toastEl.classList.remove('hidden');
  setTimeout(() => toastEl.classList.add('hidden'), 3000);
}

function refreshMenu() {
  $('player-id').textContent = 'ID: ' + profile.id;
  $('preview-name').textContent = profile.name;
  $('gorilla-preview').style.background = profile.color;
  $('name-input').value = profile.name;
  $('total-bananas').textContent = profile.bananas;
  $('hat-select').value = profile.hat || '';
  document.querySelectorAll('.color-dot').forEach(d => {
    d.classList.toggle('selected', d.dataset.color === profile.color);
  });
}

function buildColorGrid() {
  const grid = $('color-grid');
  grid.innerHTML = '';
  COLOR_PRESETS.forEach(p => {
    const d = document.createElement('div');
    d.className = 'color-dot';
    d.dataset.color = p.css;
    d.style.background = p.css;
    d.title = p.name;
    d.addEventListener('click', () => {
      profile.color = p.css;
      saveProfile();
      refreshMenu();
      showToast('Cor atualizada! 🎨', p.css);
    });
    grid.appendChild(d);
  });
}

function buildHatSelect() {
  const sel = $('hat-select');
  ORIGINAL_HATS.forEach(h => {
    const opt = document.createElement('option');
    opt.value = h;
    opt.textContent = '🎩 ' + h.replace(/_/g, ' ');
    sel.appendChild(opt);
  });
  sel.addEventListener('change', () => {
    profile.hat = sel.value;
    saveProfile();
    showToast('Chapéu atualizado! 🎩');
  });
}

/* ---------- Eventos do Menu ---------- */
$('copy-id').addEventListener('click', () => {
  navigator.clipboard.writeText(profile.id).then(() => showToast('ID copiado!'));
});
$('new-id').addEventListener('click', () => {
  profile.id = genId();
  saveProfile();
  refreshMenu();
  showToast('Novo ID gerado!');
});
$('name-input').addEventListener('input', (e) => {
  profile.name = e.target.value || 'Gorila';
  saveProfile();
  $('preview-name').textContent = profile.name;
});
$('save-name').addEventListener('click', () => {
  profile.name = $('name-input').value || 'Gorila';
  saveProfile();
  refreshMenu();
  showToast('Nome salvo!');
});
$('btn-play').addEventListener('click', () => startSoloGame());
$('btn-online').addEventListener('click', () => {
  $('online-panel').classList.toggle('hidden');
  showToast('Conectando ao Supabase/Vercel (simulado)...');
});
$('btn-help').addEventListener('click', () => helpModal.classList.remove('hidden'));
$('close-help').addEventListener('click', () => helpModal.classList.add('hidden'));
$('hud-back').addEventListener('click', () => {
  gameScreen.classList.add('hidden');
  menuScreen.classList.remove('hidden');
  if (renderer) renderer.domElement.style.display = 'none';
  showToast('De volta ao menu! 🦍');
});

/* ---------- Three.js / Jogo ---------- */
let scene, camera, renderer, player, playerParts, velocity, handTargets;
let bananas = [], clock = new THREE.Clock(), lastTime = 0;
let isOnline = false, roomName = '', playersOnline = 1;
let joysticks = { left: { x: 0, y: 0 }, right: { x: 0, y: 0 } };

// Materiais
function mat(color, rough = 0.9) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: rough, metalness: 0.1 });
  return m;
}

// Loader OBJ (para mapas/chapéus originais do GitHub)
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

async function attachHat(gorilla, hatName) {
  if (!hatName) return;
  try {
    const hat = await loadOriginalPackage('hats/' + hatName);
    hat.scale.setScalar(0.35);
    hat.position.set(0, 2.02, 0);
    gorilla.add(hat);
  } catch (e) { console.warn('chapéu não carregou:', hatName, e); }
}

/* ---------- Fábrica de gorila (corpo + braços com IK) ---------- */
function makeGorilla(colorCss) {
  const g = new THREE.Group();
  // Corpo (esfera simplificada para o Web, o Godot tem o modelo IK completo)
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 16), mat(colorCss));
  body.position.y = 0.6;
  g.add(body);
  // Braços (2 analógicos controlam a posição das mãos)
  const armL = segment(0.08, 1.2, mat(colorCss, 0.7));
  armL.position.set(-0.45, 1.2, 0);
  g.add(armL);
  const armR = segment(0.08, 1.2, mat(colorCss, 0.7));
  armR.position.set(0.45, 1.2, 0);
  g.add(armR);
  // Mãos (esferas)
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat(colorCss, 0.5));
  handL.position.set(-0.45, 1.2, 0);
  g.add(handL);
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat(colorCss, 0.5));
  handR.position.set(0.45, 1.2, 0);
  g.add(handR);
  // Cabeça
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 12), mat('#111'));
  head.position.set(0, 1.8, 0);
  g.add(head);
  // Olhos
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat('#fff'));
  eyeL.position.set(-0.12, 1.85, 0.25);
  g.add(eyeL);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mat('#fff'));
  eyeR.position.set(0.12, 1.85, 0.25);
  g.add(eyeR);
  return { group: g, body, armL, armR, handL, handR, head };
}

function segment(r, len, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 12), material);
  return m;
}

function placeSegment(mesh, fromWorld, toWorld) {
  const dir = new THREE.Vector3().subVectors(toWorld, fromWorld);
  const len = dir.length();
  mesh.scale.set(1, len, 1);
  mesh.position.copy(fromWorld).add(dir.multiplyScalar(0.5));
  const up = new THREE.Vector3(0, 1, 0);
  const dirLocal = dir.clone().normalize();
  mesh.quaternion.setFromUnitVectors(up, dirLocal);
}

/* ---------- Mapas (originais + fallback) ---------- */
async function buildMap(name) {
  // 1) Tenta o mapa original (GitHub)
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
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  // Chão
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), mat(0x333333));
  ground.rotation.x = -Math.PI / 2;
  world.add(ground);
  // Cidade / Cânion / Praia
  match (name) {
    case 'cidade':
      for (let i = 0; i < 14; i++) {
        const x = rnd(-34, 34), z = rnd(-34, 34);
        if (Math.hypot(x, z) < 10) continue;
        const h = rnd(4, 12);
        box(5, h, 5, x, h * 0.5, z, 0x555560);
      }
      break;
    case 'canion':
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * 2 * i / 16;
        const pos = { x: Math.cos(a) * 38, y: 4, z: Math.sin(a) * 38 };
        box(10, 9, 6, pos.x, pos.y, pos.z, 0x654226);
      }
      break;
    case 'praia':
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 26), mat(0x1572bf, 0.3));
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(0, 0.05, -52);
      world.add(sea);
      break;
  }
  scene.add(world);
  spawnBananas();
}

/* ---------- Loop principal ---------- */
function initThree() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87b5d6);
  scene.fog = new THREE.Fog(0x87b5d6, 40, 110);
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 5, 15);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  $('game-canvas-wrap').appendChild(renderer.domElement);

  const light = new THREE.DirectionalLight(0xffffff, 1);
  light.position.set(10, 20, 10);
  light.castShadow = true;
  scene.add(light);
  scene.add(new THREE.AmbientLight(0x404040, 0.8));

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function startSoloGame() {
  menuScreen.classList.add('hidden');
  gameScreen.classList.remove('hidden');
  renderer.domElement.style.display = 'block';
  initThree();
  buildMap($('map-select').value || 'lowpoly');
  
  // Criar gorila
  const p = makeGorilla(profile.color);
  player = p.group;
  playerParts = p;
  player.position.set(0, 0.5, 0);
  scene.add(player);
  attachHat(player, profile.hat); // Chapéu original

  velocity = new THREE.Vector3(0, 0, 0);
  handTargets = [new THREE.Vector3(), new THREE.Vector3()];
  
  lastTime = performance.now();
  animate();
  showToast('Jogo iniciado! Use os analógicos para empurrar o chão. 🦍');
}

function animate() {
  if (gameScreen.classList.contains('hidden')) return;
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  // Locomoção (empurrar chão com mãos)
  // Analógico esquerdo -> mão esquerda (joysticks.left)
  // Analógico direito -> mão direita (joysticks.right)
  const speed = 5;
  const pushL = joysticks.left.y > 0.3 ? joysticks.left.y * speed : 0;
  const pushR = joysticks.right.y > 0.3 ? joysticks.right.y * speed : 0;
  
  // Simula o empurrão: se as mãos empurram o chão, o gorila se move para frente
  velocity.z -= (pushL + pushR) * dt * 2;
  velocity.y -= 9.8 * dt; // gravidade
  velocity.y += 0.5; // salto automático (simulação)
  
  player.position.add(velocity.clone().multiplyScalar(dt));
  player.position.y = Math.max(0.5, player.position.y); // chão
  
  // Braços seguem os analógicos
  placeSegment(playerParts.armL, playerParts.body.position, new THREE.Vector3(-0.45 + joysticks.left.x, 1.2 + joysticks.left.y, 0));
  placeSegment(playerParts.armR, playerParts.body.position, new THREE.Vector3(0.45 + joysticks.right.x, 1.2 + joysticks.right.y, 0));
  playerParts.handL.position.copy(playerParts.armL.position.clone().add(new THREE.Vector3(0, 0.6, 0)));
  playerParts.handR.position.copy(playerParts.armR.position.clone().add(new THREE.Vector3(0, 0.6, 0)));

  // Bananas
  bananas.forEach((b, i) => {
    b.rotation.y += dt * 2;
    if (player.position.distanceTo(b.position) < 1.2) {
      scene.remove(b);
      bananas.splice(i, 1);
      profile.bananas++;
      saveProfile();
      refreshMenu();
      $('hud-banana-count').textContent = profile.bananas;
      showToast('Banana coletada! 🍌');
    }
  });

  renderer.render(scene, camera);
  // Câmera segue o gorila
  camera.position.lerp(new THREE.Vector3(player.position.x, player.position.y + 5, player.position.z + 15), 0.1);
  camera.lookAt(player.position);
}

/* ---------- Analógicos (Touch/Mouse) ---------- */
function setupJoystick(el, id) {
  const base = el.querySelector('.joy-base');
  const knob = el.querySelector('.joy-knob');
  let active = false, startX = 0, startY = 0, curX = 0, curY = 0;
  const maxDist = 40;
  
  const onStart = (e) => {
    active = true;
    const rect = base.getBoundingClientRect();
    startX = rect.left + rect.width / 2;
    startY = rect.top + rect.height / 2;
    e.preventDefault();
  };
  const onMove = (e) => {
    if (!active) return;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const dx = clientX - startX;
    const dy = clientY - startY;
    const dist = Math.hypot(dx, dy);
    const norm = dist > maxDist ? maxDist / dist : 1;
    curX = (dx / maxDist) * norm;
    curY = (dy / maxDist) * norm;
    knob.style.transform = `translate(${curX * maxDist}px, ${curY * maxDist}px)`;
    joysticks[id] = { x: curX, y: curY };
    e.preventDefault();
  };
  const onEnd = () => {
    active = false;
    curX = 0; curY = 0;
    knob.style.transform = 'translate(0, 0)';
    joysticks[id] = { x: 0, y: 0 };
  };
  base.addEventListener('mousedown', onStart);
  base.addEventListener('touchstart', onStart, { passive: false });
  window.addEventListener('mousemove', onMove);
  window.addEventListener('touchmove', onMove, { passive: false });
  window.addEventListener('mouseup', onEnd);
  window.addEventListener('touchend', onEnd);
}

setupJoystick($('joy-left'), 'left');
setupJoystick($('joy-right'), 'right');

/* ---------- Inicialização ---------- */
buildColorGrid();
buildHatSelect();
refreshMenu();
