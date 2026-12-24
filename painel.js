// Painel do app: escolhe qual tela do Runtime vai em qual monitor
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VISTAS = [
  ['operador', 'Operador'], ['palco', 'Palco'], ['overlay', 'Overlay'], ['mini', 'Mini'],
  ['agenda', 'Agenda'], ['controle', 'Controle'], ['relatorio', 'Relatório']
];
let S = null;          // estado vindo do app
let rascunho = null;   // configuração sendo editada
let mudou = false;

function chaveDe(txt) {
  const t = String(txt || '').trim();
  const m = t.match(/[?&]k=([^&#\s]+)/);
  return m ? decodeURIComponent(m[1]) : t;
}
function marcarMudou(v = true) { mudou = v; $('#salvo').textContent = v ? 'Alterações não salvas' : 'Salvo'; }

function renderMonitores() {
  $('#mons').innerHTML = S.monitores.map(m => `<div class="mon"><span class="n">${m.n}</span><b>${esc(m.nome)}${m.principal ? ' · principal' : ''}</b><span class="dim">${m.w}×${m.h}</span></div>`).join('');
}
function opcoesMonitor(sel) {
  const ok = S.monitores.some(m => m.id === String(sel));
  return S.monitores.map(m => `<option value="${m.id}" ${m.id === String(sel) ? 'selected' : ''}>${m.n} · ${esc(m.nome)} (${m.w}×${m.h})</option>`).join('')
    + (sel && !ok ? `<option value="${esc(sel)}" selected>Desconectado (volta quando ligar)</option>` : '')
    + `<option value="" ${!sel ? 'selected' : ''}>Escolher…</option>`;
}
function renderTelas() {
  $('#telas').innerHTML = rascunho.telas.map(t => {
    const aberta = S.abertas.includes(t.id);
    return `<tr data-id="${esc(t.id)}">
      <td><input type="text" data-f="nome" value="${esc(t.nome)}" aria-label="Nome da tela"></td>
      <td><select data-f="vista" aria-label="Tela do Runtime">${VISTAS.map(([v, n]) => `<option value="${v}" ${v === t.vista ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
      <td><select data-f="monitor" aria-label="Monitor">${opcoesMonitor(t.monitor)}</select></td>
      <td><input type="checkbox" data-f="cheia" ${t.cheia ? 'checked' : ''} aria-label="Tela cheia"></td>
      <td><input type="text" data-f="tela" value="${esc(t.tela || '')}" placeholder="Geral" ${t.vista === 'palco' ? '' : 'disabled'} aria-label="Quem é esta tela de palco"></td>
      <td><span class="st ${aberta ? 'on' : ''}"><i></i>${aberta ? 'Aberta' : 'Fechada'}</span></td>
      <td><div class="acoes">${aberta ? `<button data-a="fechar">Fechar</button>` : `<button data-a="abrir">Abrir</button>`}<button data-a="remover" class="verm" title="Remover esta tela">✕</button></div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="7" class="dim">Nenhuma tela. Toque em "+ Adicionar tela".</td></tr>`;
}
function render() {
  renderMonitores();
  renderTelas();
  $('#chave').value = rascunho.chave || '';
  $('#oIniciar').checked = !!rascunho.abrirAoIniciar;
  $('#oWindows').checked = !!rascunho.abrirComWindows;
  $('#ver').textContent = 'v' + S.versao;
}

async function salvar() {
  rascunho.chave = chaveDe($('#chave').value);
  S = await window.rt.salvar(rascunho);
  rascunho = JSON.parse(JSON.stringify(S.config));
  marcarMudou(false); render();
}

$('#telas').addEventListener('input', e => {
  const tr = e.target.closest('tr'); const f = e.target.dataset.f; if (!tr || !f) return;
  const t = rascunho.telas.find(x => x.id === tr.dataset.id);
  t[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (f === 'vista') { if (t.vista === 'palco' && t.cheia == null) t.cheia = true; renderTelas(); }
  marcarMudou();
});
$('#telas').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const id = b.closest('tr').dataset.id;
  if (b.dataset.a === 'remover') { rascunho.telas = rascunho.telas.filter(t => t.id !== id); marcarMudou(); renderTelas(); return; }
  if (mudou) await salvar();
  S = b.dataset.a === 'abrir' ? await window.rt.abrir(id) : await window.rt.fechar(id);
  renderTelas();
});
$('#bAdd').onclick = () => {
  const n = rascunho.telas.length + 1;
  rascunho.telas.push({ id: 't' + Date.now().toString(36), nome: 'Tela ' + n, vista: 'palco', monitor: '', cheia: true, tela: '' });
  marcarMudou(); renderTelas();
};
$('#chave').addEventListener('input', () => marcarMudou());
$('#oIniciar').addEventListener('change', () => { rascunho.abrirAoIniciar = $('#oIniciar').checked; marcarMudou(); });
$('#oWindows').addEventListener('change', () => { rascunho.abrirComWindows = $('#oWindows').checked; marcarMudou(); });
$('#bSalvar').onclick = salvar;
$('#bAbrir').onclick = async () => { if (mudou) await salvar(); S = await window.rt.abrir(); renderTelas(); };
$('#bFechar').onclick = async () => { S = await window.rt.fechar(); renderTelas(); };
$('#bRecarregar').onclick = async () => { S = await window.rt.recarregar(); };
$('#bIdent').onclick = () => window.rt.identificar();
$('#bSite').onclick = () => window.rt.abrirSite();

window.rt.aoMudar(s => { S = s; if (!mudou) rascunho = JSON.parse(JSON.stringify(s.config)); render(); });
window.rt.estado().then(s => { S = s; rascunho = JSON.parse(JSON.stringify(s.config)); render(); marcarMudou(false); $('#salvo').textContent = ''; });
