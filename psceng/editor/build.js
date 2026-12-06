// PsEng — botão "Compilar": envia o projeto ao GitHub Actions (.github/workflows/psceng-compilar.yml)
// e acompanha o run até o fim. O binário sai como artefato do run (link na tela).
//
// Autenticação: um token do GitHub (fine-grained, com permissão "Actions: write" e
// "Contents: read" neste repositório) digitado pelo usuário. Fica só no localStorage deste
// navegador; nunca é enviado a outro lugar além de api.github.com.
(function () {
  "use strict";

  const WORKFLOW = "psceng-compilar.yml";
  const LS_TOKEN = "psceng.gh.token";
  const LS_REPO = "psceng.gh.repo";
  const LS_REF = "psceng.gh.ref";
  const MAX_INPUT = 60000; // limite do GitHub: 65 535 caracteres por input
  const API = "https://api.github.com";

  function bytesToBase64(bytes) {
    let s = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(s);
  }

  // JSON -> gzip -> base64. Usa CompressionStream (navegadores modernos).
  async function compressProject(project) {
    if (typeof CompressionStream === "undefined") throw new Error("este navegador não suporta CompressionStream");
    const raw = new TextEncoder().encode(JSON.stringify(project));
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("gzip"));
    const gz = new Uint8Array(await new Response(stream).arrayBuffer());
    return bytesToBase64(gz);
  }

  function newBuildId() {
    const t = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
    return "b" + t + Math.random().toString(36).slice(2, 6);
  }

  function headers(token) {
    return {
      "Accept": "application/vnd.github+json",
      "Authorization": "Bearer " + token,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    };
  }

  // Dispara o workflow. Retorna { buildId, runsUrl } ou lança erro com mensagem legível.
  async function dispatchBuild({ project, alvo, token, repo, ref, fetchFn }) {
    const f = fetchFn || fetch;
    if (!token) throw new Error("informe o token do GitHub");
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo || "")) throw new Error("repositório inválido (use dono/nome)");
    const projeto = await compressProject(project);
    if (projeto.length > MAX_INPUT) {
      throw new Error(`projeto grande demais para o envio (${projeto.length} caracteres, limite ${MAX_INPUT}). Reduza as texturas.`);
    }
    const buildId = newBuildId();
    const url = `${API}/repos/${repo}/actions/workflows/${WORKFLOW}/dispatches`;
    const res = await f(url, {
      method: "POST",
      headers: headers(token),
      body: JSON.stringify({ ref: ref || "main", inputs: { build_id: buildId, alvo, projeto } }),
    });
    if (res.status === 204) return { buildId, runsUrl: `https://github.com/${repo}/actions/workflows/${WORKFLOW}` };
    throw new Error(await explainError(res));
  }

  async function explainError(res) {
    let msg = "";
    try { msg = (await res.json()).message || ""; } catch (e) { /* sem corpo */ }
    if (res.status === 401) return "token inválido ou expirado";
    if (res.status === 403) return "token sem permissão (precisa de Actions: write) ou limite da API: " + msg;
    if (res.status === 404) return "workflow ou repositório não encontrado (confira o repo e o ref): " + msg;
    if (res.status === 422) return "GitHub recusou o envio: " + msg;
    return `falha HTTP ${res.status}: ${msg}`;
  }

  // Procura o run pelo build_id (aparece em display_title por causa do run-name).
  async function findRun({ buildId, token, repo, fetchFn }) {
    const f = fetchFn || fetch;
    const url = `${API}/repos/${repo}/actions/workflows/${WORKFLOW}/runs?event=workflow_dispatch&per_page=20`;
    const res = await f(url, { headers: headers(token) });
    if (!res.ok) throw new Error(await explainError(res));
    const data = await res.json();
    return (data.workflow_runs || []).find((r) => (r.display_title || r.name || "").includes(buildId)) || null;
  }

  // Acompanha até o fim. onUpdate(run) é chamado a cada consulta.
  async function watchBuild({ buildId, token, repo, onUpdate, intervalMs = 8000, maxTries = 90, fetchFn, sleep }) {
    const wait = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    for (let i = 0; i < maxTries; i++) {
      const run = await findRun({ buildId, token, repo, fetchFn });
      if (run && onUpdate) onUpdate(run);
      if (run && run.status === "completed") return run;
      await wait(intervalMs);
    }
    throw new Error("tempo esgotado acompanhando o build; veja a aba Actions do repositório");
  }

  const api = { compressProject, dispatchBuild, findRun, watchBuild, newBuildId, MAX_INPUT, WORKFLOW, LS_TOKEN, LS_REPO, LS_REF };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.PsEngBuild = api;
})();
