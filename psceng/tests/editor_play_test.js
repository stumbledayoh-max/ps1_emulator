// Testa a prévia (▶) do editor com o projeto de plataforma, em DOM simulado.
// Confere: queda até o chão, andar, pulo, pouso e restauração ao parar.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
const ED = path.join(ROOT, 'editor') + path.sep;
const EX = path.join(ROOT, 'examples', 'platformer') + path.sep;

const html = fs.readFileSync(ED + 'index.html', 'utf8').replace('<script src="app.js"></script>', '');
const project = JSON.parse(fs.readFileSync(EX + 'project.json', 'utf8'));
for (const k of Object.keys(project.assets)) {
  project.assets[k] = 'data:image/png;base64,' + fs.readFileSync(EX + project.assets[k]).toString('base64');
}

const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
const ctx = new Proxy({}, {
  get: (t, k) => (k in t ? t[k] : (k === 'measureText' ? () => ({ width: 0 }) : () => ({}))),
  set: (t, k, v) => { t[k] = v; return true; },
});
window.HTMLCanvasElement.prototype.getContext = () => ctx;
window.localStorage.setItem('psceng.project.v1', JSON.stringify(project));
window.Image = class { set src(v) { this._s = v; setTimeout(() => this.onload && this.onload(), 0); } get src() { return this._s; } };
window.devicePixelRatio = 1;
const errors = [];
window.addEventListener('error', (e) => errors.push(e.message));
window.fetch = () => { throw new Error('rede não deve ser usada sem token'); };
window.eval(fs.readFileSync(ED + 'build.js', 'utf8'));
window.eval(fs.readFileSync(ED + 'app.js', 'utf8'));

const pos = () => Array.from(window.psceng.project.scenes.main.nodes.find((n) => n.name === "Player").pos, (v) => +v.toFixed(1));
const key = (k, type = 'keydown') => window.dispatchEvent(new window.KeyboardEvent(type, { key: k }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (id) => window.document.getElementById(id);

(async () => {
  const start = pos();
  assert.deepStrictEqual(start, [-200, 60, 0]);

  $('btn-play').click();
  await wait(700);
  assert.strictEqual(pos()[1], 85, 'o jogador deve cair até o chão (y=85)');

  const x0 = pos()[0];
  key('ArrowRight');
  await wait(800);
  key('ArrowRight', 'keyup');
  const dx = pos()[0] - x0;
  assert.ok(Math.abs(dx - 136) < 3, `andar 0,8 s a 170 px/s deve dar ~136 px (deu ${dx.toFixed(1)})`);

  key(' ');
  await wait(100);
  key(' ', 'keyup');
  await wait(50);
  assert.ok(pos()[1] < 80, 'o pulo deve subir o jogador');

  await wait(1200);
  assert.strictEqual(pos()[1], 85, 'o jogador deve pousar de novo no chão');

  $('btn-stop').click();
  await wait(50);
  assert.deepStrictEqual(pos(), start, 'ao parar, as posições voltam ao início');
  assert.deepStrictEqual(Array.from(errors), [], 'não deve haver erros de JavaScript');

  // botão Compilar: sem token não chama a rede e mostra o motivo
  $('build-token').value = '';
  $('build-go').click();
  await wait(50);
  assert.match($('build-status').textContent, /erro: informe o token/);
  $('build-close').click();
  assert.ok($('build-modal').classList.contains('hidden'));

  console.log('OK: prévia do editor — queda, andar, pulo, pouso e restauração');
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
