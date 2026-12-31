const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { listWindows, fullscreenOn } = require('./windows');
const { clean } = require('./settings');

const MAC = process.platform === 'darwin';
const SHORTCUTS = ['Control+Alt+B', 'Control+Shift+Alt+B', 'Control+Alt+K'];
const SCENES = [['eat', 'Feed them'], ['sleep', 'Bedtime'], ['love', 'Love time'], ['climb', 'Go climbing'], ['chase', 'Play chase'], ['angry', 'Make Badmas mad']];

if (process.env.CATS_DATA) app.setPath('userData', process.env.CATS_DATA);
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let win, panel, tray, shortcut, wanted = true, blocked = false, ready = false, last = '', settings = clean();

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { setWanted(true); openPanel(); });
  app.whenReady().then(start);
}

function start() {
  if (MAC) app.dock.hide();
  let first = false;
  try { settings = clean(JSON.parse(fs.readFileSync(settingsFile(), 'utf8'))); } catch { first = true; }
  bindShortcut();
  win = new BrowserWindow({
    ...screen.getPrimaryDisplay().bounds,
    transparent: true, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, show: false, title: 'Bhondu and Badmas', enableLargerThanScreen: true, roundedCorners: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  onTop();
  win.setIgnoreMouseEvents(true);            // every click goes straight through to your apps
  win.webContents.on('render-process-gone', () => { ready = false; if (!win.isDestroyed()) win.reload(); });
  win.loadFile(path.join(__dirname, 'index.html'));
  screen.on('display-metrics-changed', () => { if (!win.isDestroyed()) win.setBounds(screen.getPrimaryDisplay().bounds); });
  createTray();
  if (first) { save(); openPanel(); }        // the first time, show people where everything is
  setInterval(look, 150);
  setInterval(() => {
    if (!ready || win.isDestroyed() || !win.isVisible()) return;
    const c = screen.getCursorScreenPoint(), b = win.getBounds();
    win.webContents.send('cursor', c.x - b.x, c.y - b.y);
  }, 100);
}

function onTop() {
  win.setAlwaysOnTop(true, 'screen-saver');
  if (MAC) win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false, skipTransformProcessType: true });
}

function bindShortcut() {
  globalShortcut.unregisterAll();
  shortcut = [settings.shortcut, ...SHORTCUTS].filter(Boolean).find(k => { try { return globalShortcut.register(k, () => setWanted(!wanted)); } catch { return false; } }) || '';
}
const pretty = k => MAC ? k.replace('Alt', 'Option').replace('Super', 'Command').replaceAll('+', ' + ') : k.replace('Control', 'Ctrl').replace('Super', 'Windows').replaceAll('+', ' + ');

const fromScreen = r => MAC ? r : screen.screenToDipRect(null, r);
const toScreen = r => MAC ? r : screen.dipToScreenRect(null, r);

function look() {
  if (!ready || win.isDestroyed()) return;
  const d = screen.getPrimaryDisplay(), o = win.getBounds();
  try {
    const full = fullscreenOn(toScreen(d.bounds));
    if (full !== blocked) { blocked = full; apply(); }
    if (!win.isVisible()) return;
    const windows = settings.climb ? listWindows().map(w => { const r = fromScreen(w.rect); return { id: w.id, x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height }; }) : [];
    const a = d.workArea, state = { work: { x: a.x - o.x, y: a.y - o.y, w: a.width, h: a.height - 7 }, windows, settings };
    const key = JSON.stringify(state);
    if (key !== last) { last = key; win.webContents.send('world', state); }
  } catch (e) { console.error('Could not read window positions:', e.message); }
}

function setWanted(on) { wanted = on; apply(); }
function apply() {
  if (!ready || win.isDestroyed()) return;
  const on = wanted && !blocked;
  if (on && !win.isVisible()) { win.showInactive(); onTop(); last = ''; }
  if (!on && win.isVisible()) win.hide();
  win.webContents.send('running', on); tell();
}
function ask(what) { if (!SCENES.some(([k]) => k === what) || !win || win.isDestroyed()) return; setWanted(true); win.webContents.send('ask', what); }
function save() { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2)); } catch (e) { console.error(e.message); } }

/* ---------- settings window ---------- */
const login = () => MAC ? {} : { path: process.execPath, args: app.isPackaged ? [] : [`"${app.getAppPath()}"`] };
const state = () => ({ settings, shortcut, shortcutText: pretty(shortcut), mac: MAC, shown: wanted, login: app.getLoginItemSettings(login()).openAtLogin, scenes: SCENES, version: app.getVersion() });
function tell() { if (panel && !panel.isDestroyed()) panel.webContents.send('state', state()); if (tray) buildMenu(); }

function openPanel() {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); return; }
  panel = new BrowserWindow({
    width: 460, height: 720, useContentSize: true, minWidth: 380, minHeight: 420, maximizable: false, fullscreenable: false, show: false, autoHideMenuBar: true,
    title: 'Bhondu and Badmas', backgroundColor: '#1d1a26', icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true },
  });
  panel.setMenu(null); panel.once('ready-to-show', () => panel.show());
  panel.loadFile(path.join(__dirname, 'panel.html'));
}

const fromPanel = e => panel && !panel.isDestroyed() && e.sender === panel.webContents;
ipcMain.on('ready', () => { ready = true; last = ''; look(); apply(); });
ipcMain.handle('state', () => state());
ipcMain.on('set', (e, change) => {
  if (!fromPanel(e)) return;
  const old = settings.shortcut; settings = clean({ ...settings, ...change });
  if (settings.shortcut !== old) bindShortcut();
  save(); last = ''; tell();
});
ipcMain.on('login', (e, on) => { if (fromPanel(e)) { app.setLoginItemSettings({ ...login(), openAtLogin: !!on }); tell(); } });
ipcMain.on('show', (e, on) => { if (fromPanel(e)) setWanted(!!on); });
ipcMain.on('scene', (e, what) => { if (fromPanel(e)) ask(what); });
ipcMain.on('quit', e => { if (fromPanel(e)) app.quit(); });

app.on('web-contents-created', (_, c) => { c.setWindowOpenHandler(() => ({ action: 'deny' })); c.on('will-navigate', e => e.preventDefault()); });

/* ---------- tray / menu bar ---------- */
function createTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize(MAC ? { width: 20, height: 20 } : { width: 32, height: 32 }));
  if (!MAC) tray.on('click', openPanel);
  buildMenu();
}
function buildMenu() {
  tray.setToolTip(`Bhondu and Badmas${shortcut ? ` (${pretty(shortcut)})` : ''}`);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Settings…', click: openPanel },
    { label: wanted ? 'Hide the cats' : 'Show the cats', accelerator: shortcut || undefined, registerAccelerator: false, click: () => setWanted(!wanted) },
    { type: 'separator' },
    ...SCENES.map(([what, label]) => ({ label, click: () => ask(what) })),
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

app.on('activate', openPanel);
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
