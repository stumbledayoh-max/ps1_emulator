// Testa a lógica do botão Compilar (editor/build.js) com fetch simulado. Sem rede.
const assert = require('assert');
const zlib = require('zlib');
const path = require('path');
const B = require(path.join(__dirname, '..', 'editor', 'build.js'));

const project = { format: 'psceng-project', version: 1, name: 'Teste', mainScene: 'main', scenes: {}, assets: {} };

function fakeFetch(handler) {
  const calls = [];
  const fn = async (url, opts) => {
    calls.push({ url, opts });
    const r = handler(url, opts);
    return { status: r.status, ok: r.status >= 200 && r.status < 300,
      json: async () => r.body || {} };
  };
  fn.calls = calls;
  return fn;
}

(async () => {
  // 1) compressão: base64 -> gunzip devolve o mesmo JSON
  const b64 = await B.compressProject(project);
  const back = JSON.parse(zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'));
  assert.deepStrictEqual(back, project, 'gzip+base64 deve ser reversível');

  // 2) dispara o workflow certo, com inputs válidos
  let f = fakeFetch(() => ({ status: 204 }));
  const r = await B.dispatchBuild({ project, alvo: 'psp', token: 'tok', repo: 'dono/repo', ref: 'main', fetchFn: f });
  assert.match(r.buildId, /^b\d+[a-z0-9]+$/);
  const c = f.calls[0];
  assert.strictEqual(c.url, 'https://api.github.com/repos/dono/repo/actions/workflows/psceng-compilar.yml/dispatches');
  assert.strictEqual(c.opts.method, 'POST');
  assert.strictEqual(c.opts.headers.Authorization, 'Bearer tok');
  const body = JSON.parse(c.opts.body);
  assert.strictEqual(body.ref, 'main');
  assert.strictEqual(body.inputs.alvo, 'psp');
  assert.strictEqual(body.inputs.build_id, r.buildId);
  assert.ok(body.inputs.projeto.length > 0 && body.inputs.projeto.length <= B.MAX_INPUT);

  // 3) erros de token/permissão viram mensagem legível
  f = fakeFetch(() => ({ status: 401, body: { message: 'Bad credentials' } }));
  await assert.rejects(B.dispatchBuild({ project, alvo: 'ps2', token: 'x', repo: 'a/b', fetchFn: f }), /token inválido/);
  f = fakeFetch(() => ({ status: 403, body: { message: 'Resource not accessible' } }));
  await assert.rejects(B.dispatchBuild({ project, alvo: 'ps2', token: 'x', repo: 'a/b', fetchFn: f }), /Actions: write/);

  // 4) sem token ou repo inválido nem chega à rede
  f = fakeFetch(() => ({ status: 204 }));
  await assert.rejects(B.dispatchBuild({ project, alvo: 'psp', token: '', repo: 'a/b', fetchFn: f }), /informe o token/);
  await assert.rejects(B.dispatchBuild({ project, alvo: 'psp', token: 'x', repo: 'semBarra', fetchFn: f }), /repositório inválido/);
  assert.strictEqual(f.calls.length, 0);

  // 5) projeto grande demais é recusado antes do envio
  const big = { ...project, assets: { t: 'data:image/png;base64,' + require('crypto').randomBytes(60000).toString('base64') } };
  f = fakeFetch(() => ({ status: 204 }));
  await assert.rejects(B.dispatchBuild({ project: big, alvo: 'psp', token: 'x', repo: 'a/b', fetchFn: f }), /grande demais/);
  assert.strictEqual(f.calls.length, 0);

  // 6) acompanhamento: acha o run pelo build_id e para quando completa
  const id = 'b20261205000000abcd';
  let tries = 0;
  f = fakeFetch(() => {
    tries++;
    const runs = tries < 2 ? [] : [
      { display_title: 'Compilar outro (psp)', status: 'completed', conclusion: 'success', html_url: 'x' },
      { display_title: `Compilar ${id} (psp)`, status: 'completed', conclusion: 'success', html_url: 'https://github.com/a/b/actions/runs/1' },
    ];
    return { status: 200, body: { workflow_runs: runs } };
  });
  const seen = [];
  const run = await B.watchBuild({ buildId: id, token: 'x', repo: 'a/b', fetchFn: f, sleep: async () => {}, onUpdate: (x) => seen.push(x.status) });
  assert.strictEqual(run.conclusion, 'success');
  assert.strictEqual(run.html_url, 'https://github.com/a/b/actions/runs/1');
  assert.ok(tries >= 2, 'deve consultar mais de uma vez até achar o run');

  console.log('OK: botão Compilar (compressão, envio, erros, acompanhamento)');
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
