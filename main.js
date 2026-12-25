// Runtime · app de computador (Windows)
// Abre cada tela do Runtime no monitor certo, em tela cheia, e reposiciona sozinho
// quando um monitor ou HDMI é desligado e ligado de novo.
const { app, BrowserWindow, screen, ipcMain, powerSaveBlocker, shell, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');

const SITE = 'https://vntsstagetimer.vercel.app/';
const ICONE = path.join(__dirname, 'icon.png');
// Telas que podem abrir pelo link sem login (cada uma com seu próprio armazenamento)
const PUBLICAS = ['palco', 'overlay', 'mini', 'agenda'];

const PADRAO = {
  chave: '',
  abrirAoIniciar: false,
  abrirComWindows: false,
  telas: [
    { id: 't2', nome: 'Palco (splitter)', vista: 'palco', monitor: null, cheia: true, tela: '' }
  ]
};

const arqConfig = () => path.join(app.getPath('userData'), 'config.json');
function lerConfig() {
  try { return { ...PADRAO, ...JSON.parse(fs.readFileSync(arqConfig(), 'utf8')) }; }
  catch (e) { return JSON.parse(JSON.stringify(PADRAO)); }
}
function salvarConfig(c) {
  fs.mkdirSync(path.dirname(arqConfig()), { recursive: true });
  fs.writeFileSync(arqConfig(), JSON.stringify(c, null, 2));
}

let cfg;
let painel = null;      // janela de Telas e monitores
let principal = null;   // janela principal: o site do Runtime
const janelas = new Map();   // id da tela -> BrowserWindow
let bloqueioSono = null;

/* ---------- monitores ---------- */
function monitores() {
  const principal = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays()
    .slice().sort((a, b) => a.bounds.x - b.bounds.x || a.bounds.y - b.bounds.y)
    .map((d, i) => ({
      id: String(d.id), n: i + 1, nome: d.label || `Monitor ${i + 1}`,
      w: d.size.width, h: d.size.height, x: d.bounds.x, y: d.bounds.y, principal: d.id === principal
    }));
}
const acharMonitor = id => screen.getAllDisplays().find(d => String(d.id) === String(id)) || null;

/* ---------- telas ---------- */
function usaChave(t) { return PUBLICAS.includes(t.vista) && !!cfg.chave; }
function urlDe(t) {
  return SITE + '#' + t.vista + (usaChave(t) ? '?k=' + encodeURIComponent(cfg.chave) : '');
}
function particao(t) {
  // Telas com login dividem a mesma sessão (entra uma vez só).
  // Telas sem login têm armazenamento próprio, para cada uma lembrar "quem é esta tela".
  return usaChave(t) ? 'persist:tela-' + t.id : 'persist:runtime';
}

function encaixar(w, t) {
  if (!w || w.isDestroyed()) return;
  const d = acharMonitor(t.monitor);
  const alvo = d || screen.getPrimaryDisplay();
  if (w.isFullScreen()) w.setFullScreen(false);
  if (t.cheia && d) {
    w.setBounds(alvo.bounds);
    w.setFullScreen(true);
  } else {
    const wa = alvo.workArea;
    const largura = Math.min(1280, wa.width), altura = Math.min(820, wa.height);
    w.setBounds({ x: wa.x + Math.round((wa.width - largura) / 2), y: wa.y + Math.round((wa.height - altura) / 2), width: largura, height: altura });
  }
}

function abrirTela(t) {
  let w = janelas.get(t.id);
  if (w && !w.isDestroyed()) { encaixar(w, t); w.show(); w.webContents.loadURL(urlDe(t)); return; }
  w = new BrowserWindow({
    show: false,
    title: 'Runtime · ' + t.nome,
    backgroundColor: '#0b0a07',
    autoHideMenuBar: true,
    icon: ICONE,
    webPreferences: {
      partition: particao(t),
      preload: path.join(__dirname, 'preload-tela.js'),
      additionalArguments: ['--rt-tela=' + encodeURIComponent(t.vista === 'palco' ? (t.tela || 'todos') : '')],
      contextIsolation: true,
      sandbox: false,
      backgroundThrottling: false
    }
  });
  w.setMenuBarVisibility(false);
  janelas.set(t.id, w);
  encaixar(w, t);
  w.once('ready-to-show', () => { w.show(); encaixar(w, t); });
  w.webContents.on('did-finish-load', () => {
    // Esconde o mouse só depois de 3 s parado; mexeu, ele volta na hora
    if (t.cheia && t.vista !== 'operador' && t.vista !== 'controle') {
      w.webContents.insertCSS('html.rt-sem-mouse,html.rt-sem-mouse *{cursor:none!important}');
      w.webContents.executeJavaScript(`(()=>{if(window.__rtMouse)return;window.__rtMouse=1;let t;const el=document.documentElement;
        const mexeu=()=>{el.classList.remove('rt-sem-mouse');clearTimeout(t);t=setTimeout(()=>el.classList.add('rt-sem-mouse'),3000)};
        ['mousemove','mousedown','wheel','keydown'].forEach(ev=>addEventListener(ev,mexeu,{passive:true}));mexeu();})()`).catch(() => {});
    }
  });
  // F11 alterna tela cheia; Ctrl+R recarrega
  w.webContents.on('before-input-event', (e, inp) => {
    if (inp.type !== 'keyDown') return;
    if (inp.key === 'F11') { e.preventDefault(); w.setFullScreen(!w.isFullScreen()); }
    if (inp.control && inp.key.toLowerCase() === 'r') { e.preventDefault(); w.webContents.reload(); }
  });
  // Links para fora (ex.: YouTube) abrem no navegador
  w.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  w.on('closed', () => { janelas.delete(t.id); atualizarSono(); avisarPainel(); });
  w.loadURL(urlDe(t));
  atualizarSono();
  avisarPainel();
}

function fecharTela(id) {
  const w = janelas.get(id);
  if (w && !w.isDestroyed()) w.close();
}
function abrirTodas() { cfg.telas.forEach(abrirTela); }
function fecharTodas() { [...janelas.keys()].forEach(fecharTela); }
function recarregarTodas() { janelas.forEach(w => { if (!w.isDestroyed()) w.webContents.reloadIgnoringCache(); }); }

// Monitor desligado/religado (HDMI, splitter, dock): cada tela volta para o seu lugar
function reposicionar() {
  setTimeout(() => {
    cfg.telas.forEach(t => { const w = janelas.get(t.id); if (w) encaixar(w, t); });
    avisarPainel();
  }, 800);
}

function atualizarSono() {
  const algumaAberta = janelas.size > 0;
  if (algumaAberta && bloqueioSono === null) bloqueioSono = powerSaveBlocker.start('prevent-display-sleep');
  if (!algumaAberta && bloqueioSono !== null) { powerSaveBlocker.stop(bloqueioSono); bloqueioSono = null; }
}

/* ---------- identificar monitores ---------- */
function identificar() {
  monitores().forEach(m => {
    const d = acharMonitor(m.id);
    const w = new BrowserWindow({
      x: d.bounds.x, y: d.bounds.y, width: d.bounds.width, height: d.bounds.height,
      frame: false, transparent: true, alwaysOnTop: true, skipTaskbar: true, focusable: false,
      webPreferences: { contextIsolation: true }
    });
    w.setIgnoreMouseEvents(true);
    w.loadFile(path.join(__dirname, 'identificar.html'), { query: { n: String(m.n), nome: m.nome, r: `${m.w}x${m.h}` } });
    setTimeout(() => { if (!w.isDestroyed()) w.close(); }, 4000);
  });
}

/* ---------- painel do app ---------- */
function avisarPainel() {
  if (painel && !painel.isDestroyed()) painel.webContents.send('estado', estado());
}
function estado() {
  return { monitores: monitores(), config: cfg, abertas: [...janelas.keys()], versao: app.getVersion() };
}
function abrirPrincipal() {
  if (principal && !principal.isDestroyed()) { if (principal.isMinimized()) principal.restore(); principal.show(); principal.focus(); return; }
  principal = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600, show: false,
    title: 'Runtime', backgroundColor: '#0b0a07', autoHideMenuBar: true, icon: ICONE,
    webPreferences: { partition: 'persist:runtime', preload: path.join(__dirname, 'preload-principal.js'), contextIsolation: true, sandbox: false }
  });
  principal.setMenuBarVisibility(false);
  principal.once('ready-to-show', () => { principal.maximize(); principal.show(); });
  principal.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  principal.webContents.on('before-input-event', (e, inp) => {
    if (inp.type !== 'keyDown') return;
    if (inp.key === 'F11') { e.preventDefault(); principal.setFullScreen(!principal.isFullScreen()); }
    if (inp.control && inp.shift && inp.key.toLowerCase() === 't') { e.preventDefault(); abrirPainel(); }
    if (inp.key === 'F5' || (inp.control && inp.key.toLowerCase() === 'r')) { e.preventDefault(); principal.webContents.reloadIgnoringCache(); }
  });
  principal.webContents.on('did-fail-load', (e, code, desc, url, main) => {
    if (main) principal.loadFile(path.join(__dirname, 'sem-internet.html'));
  });
  principal.on('closed', () => { principal = null; });
  principal.loadURL(SITE);
}
function abrirPainel() {
  if (painel && !painel.isDestroyed()) { painel.show(); painel.focus(); return; }
  painel = new BrowserWindow({
    width: 1100, height: 760, minWidth: 820, minHeight: 560,
    title: 'Runtime · Telas e monitores', backgroundColor: '#0b0a07', autoHideMenuBar: true, icon: ICONE,
    webPreferences: { preload: path.join(__dirname, 'preload-painel.js'), contextIsolation: true }
  });
  painel.setMenuBarVisibility(false);
  painel.loadFile(path.join(__dirname, 'painel.html'));
  painel.on('closed', () => { painel = null; });
}

ipcMain.handle('estado', () => estado());
ipcMain.handle('salvar', (e, nova) => {
  cfg = { ...PADRAO, ...nova };
  salvarConfig(cfg);
  try { app.setLoginItemSettings({ openAtLogin: !!cfg.abrirComWindows }); } catch (err) { /* ignora */ }
  // Telas abertas seguem a configuração nova
  cfg.telas.forEach(t => { const w = janelas.get(t.id); if (w) encaixar(w, t); });
  [...janelas.keys()].forEach(id => { if (!cfg.telas.some(t => t.id === id)) fecharTela(id); });
  return estado();
});
ipcMain.handle('abrir', (e, id) => { if (id) { const t = cfg.telas.find(x => x.id === id); if (t) abrirTela(t); } else abrirTodas(); return estado(); });
ipcMain.handle('fechar', (e, id) => { if (id) fecharTela(id); else fecharTodas(); return estado(); });
ipcMain.handle('recarregar', () => { recarregarTodas(); return estado(); });
ipcMain.handle('identificar', () => { identificar(); return true; });
ipcMain.handle('abrirSite', () => { abrirPrincipal(); return true; });
ipcMain.handle('abrirConfigTelas', () => { abrirPainel(); return true; });
ipcMain.handle('versao', () => app.getVersion());
ipcMain.handle('tentarDeNovo', () => { if (principal && !principal.isDestroyed()) principal.loadURL(SITE); return true; });

/* ---------- sempre a versão mais nova do site ---------- */
// O site guarda uma cópia para funcionar como app (service worker). No app isso
// pode prender uma versão antiga, então a cada abertura a cópia é apagada.
// O login continua salvo.
async function limparCacheDoSite() {
  const parts = ['persist:runtime', ...((cfg && cfg.telas) || []).map(t => 'persist:tela-' + t.id)];
  for (const p of parts) {
    try {
      const s = session.fromPartition(p);
      await s.clearCache();
      await s.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] });
    } catch (e) { /* segue mesmo assim */ }
  }
}

/* ---------- inicialização ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => abrirPrincipal());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    cfg = lerConfig();
    await limparCacheDoSite();
    abrirPrincipal();
    screen.on('display-added', reposicionar);
    screen.on('display-removed', reposicionar);
    screen.on('display-metrics-changed', reposicionar);
    if (cfg.abrirAoIniciar) abrirTodas();
  });
  // Fechar o painel não fecha as telas; o app só sai quando tudo estiver fechado
  app.on('window-all-closed', () => app.quit());
}
