const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const { listWindows, fullscreenOn } = require('./windows');

// First free one wins. Change the first entry to use a different shortcut.
const SHORTCUTS = ['Ctrl+Alt+B', 'Ctrl+Shift+Alt+B', 'Ctrl+Alt+K'];
const SIZES = { Small: .8, Medium: 1, Large: 1.3 };

if (process.env.CATS_DATA) app.setPath('userData', process.env.CATS_DATA);
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let win, tray, shortcut, wanted = true, blocked = false, ready = false, last = '', settings = { size: 'Medium' };

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => setWanted(true));
  app.whenReady().then(start);
}

function start() {
  try { settings = { ...settings, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; } catch { /* first run */ }
  if (!SIZES[settings.size]) settings.size = 'Medium';
  shortcut = SHORTCUTS.find(k => { try { return globalShortcut.register(k, () => setWanted(!wanted)); } catch { return false; } });
  win = new BrowserWindow({
    ...screen.getPrimaryDisplay().bounds,
    transparent: true, frame: false, resizable: false, movable: false, focusable: false, skipTaskbar: true,
    alwaysOnTop: true, hasShadow: false, show: false, title: 'Bhondu and Badmas',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true);            // every click goes straight through to your apps
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('render-process-gone', () => { ready = false; win.reload(); });
  win.loadFile(path.join(__dirname, 'index.html'));
  ipcMain.on('ready', () => { ready = true; last = ''; look(); apply(); });
  screen.on('display-metrics-changed', () => win.setBounds(screen.getPrimaryDisplay().bounds));
  createTray();
  setInterval(look, 150);
  setInterval(() => {
    if (!ready || win.isDestroyed() || !win.isVisible()) return;
    const c = screen.getCursorScreenPoint(), b = win.getBounds();
    win.webContents.send('cursor', c.x - b.x, c.y - b.y);
  }, 100);
}

const dip = r => screen.screenToDipRect(null, r);

function look() {
  if (!ready || win.isDestroyed()) return;
  const d = screen.getPrimaryDisplay(), o = d.bounds;
  try {
    const full = fullscreenOn(screen.dipToScreenRect(null, o));
    if (full !== blocked) { blocked = full; apply(); }
    if (!win.isVisible()) return;
    const windows = listWindows().map(w => { const r = dip(w.rect); return { id: w.id, x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height }; });
    const a = d.workArea, state = { work: { x: a.x - o.x, y: a.y - o.y, w: a.width, h: a.height - 7 }, windows, scale: SIZES[settings.size] };
    const key = JSON.stringify(state);
    if (key !== last) { last = key; win.webContents.send('world', state); }
  } catch (e) { console.error('Could not read window positions:', e.message); }
}

function setWanted(on) { wanted = on; apply(); }
function apply() {
  if (!ready) return;
  const on = wanted && !blocked;
  if (on && !win.isVisible()) { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); last = ''; }
  if (!on && win.isVisible()) win.hide();
  win.webContents.send('running', on);
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 32, height: 32 });
  tray = new Tray(icon);
  tray.setToolTip(`Bhondu and Badmas${shortcut ? ` (${shortcut})` : ''}`);
  tray.on('click', () => setWanted(!wanted));
  const login = { path: process.execPath, args: app.isPackaged ? [] : [`"${app.getAppPath()}"`] };
  const ask = (label, what) => ({ label, click: () => { setWanted(true); win.webContents.send('ask', what); } });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Show or hide the cats', accelerator: shortcut || undefined, click: () => setWanted(!wanted) },
    { type: 'separator' },
    ask('Feed them', 'eat'), ask('Bedtime', 'sleep'), ask('Love time', 'love'), ask('Go climbing', 'climb'), ask('Make Badmas mad', 'angry'),
    { type: 'separator' },
    { label: 'Size', submenu: Object.keys(SIZES).map(size => ({ label: size, type: 'radio', checked: settings.size === size, click: () => { settings.size = size; save(); last = ''; } })) },
    { label: 'Start with Windows', type: 'checkbox', checked: app.getLoginItemSettings(login).openAtLogin, click: i => app.setLoginItemSettings({ ...login, openAtLogin: i.checked }) },
    { label: 'Quit', click: () => app.quit() },
  ]));
}
function save() { try { fs.writeFileSync(settingsFile(), JSON.stringify(settings)); } catch (e) { console.error(e.message); } }

app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
