// Runs the real app on a real screen: electron test/smoke.js OUT_DIR
// Checks that the cats appear, find an open window, climb onto it, and that the shortcut and settings work.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const out = path.resolve(process.argv.slice(2).find(a => !a.startsWith('-') && !a.endsWith('smoke.js')) || 'smoke'); fs.mkdirSync(out, { recursive: true });
process.env.CATS_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'cats-'));
const { app, BrowserWindow, globalShortcut } = require('electron');
const { listWindows } = require('../src/windows');
require('../src/main.js');
const wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0;
const ok = (name, v) => { console.log(v ? 'PASS' : 'FAIL', name); if (!v) bad++; };
const until = async (f, ms) => { for (const t = Date.now(); Date.now() - t < ms; await wait(200)) if (await f()) return true; return false; };
const named = file => BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith(file));
app.whenReady().then(async () => {
  try {
    ok('cats appear', await until(() => named('index.html')?.isVisible(), 30000));
    const w = named('index.html'), js = s => w.webContents.executeJavaScript(s);
    const shot = async (n, win = w) => fs.writeFileSync(path.join(out, n + '.png'), (await win.webContents.capturePage()).toPNG());
    ok('settings open the first time', await until(() => named('panel.html')?.isVisible(), 15000)); await wait(1200);
    const p = named('panel.html'), pj = s => p.webContents.executeJavaScript(s); await shot('panel', p);
    ok('shortcut works', ['Control+Alt+B', 'Control+Shift+Alt+B', 'Control+Alt+K'].some(k => globalShortcut.isRegistered(k)));
    await pj(`document.querySelector('[data-v=playful]').click(); document.querySelector('[data-set=shadows]').click()`);
    ok('settings reach the cats', await until(() => js(`opts.energy === 'playful' && opts.shadows === false`), 4000));
    ok('settings are saved', JSON.parse(fs.readFileSync(path.join(process.env.CATS_DATA, 'settings.json'))).energy === 'playful');
    await pj(`document.querySelector('#shown').click()`); ok('hide', await until(() => !w.isVisible(), 3000));
    await pj(`document.querySelector('#shown').click()`); ok('show', await until(() => w.isVisible(), 3000));
    p.close(); ok('cats never take focus', !w.isFocused());
    console.log('windows', JSON.stringify(listWindows())); console.log('ledges', await js('JSON.stringify(life.platforms)'));
    if (process.env.NEED_WINDOW) ok('finds the open window', listWindows().length > 0);
    if (process.env.NEED_WINDOW) ok('has somewhere to climb', await js('life.platforms.length > 1'));
    if (await js('life.platforms.length > 1')) {
      await js(`life.end(); life.sceneName='test'; { const p = life.platforms[1]; life.scene = life.go(life.badmas, p.id, (p.x1 + p.x2) / 2, true); } 0`);
      let top = false; ok('climbs onto a window', await until(async () => { if (!top && await js('life.badmas.air')) { top = true; await shot('climbing'); } return js(`!['floor', null].includes(life.badmas.plat)`); }, 25000)); await shot('on-window');
    }
    for (const [scene, clip] of [['care', 'lick'], ['love', 'lean'], ['sleep', 'sleep']]) {
      await js(`life.end(); life.cats.forEach((c,i) => { if (!c.falling) { c.plat='floor'; c.y=life.floorY(); c.x=life.work.w/2+i*120; } }); life.ask('${scene}')`);
      ok(`scene: ${scene}`, await until(() => js(`life.cats.some(c => c.clip === '${clip}')`), 25000)); await wait(1300); await shot(scene);
      if (process.platform === 'darwin' && scene === 'care') try { execFileSync('screencapture', ['-x', path.join(out, 'whole-screen.png')]); } catch (e) { console.log('no screen picture:', e.message); }
    }
    console.log('frames per second', await js(`new Promise(r=>{let n=0,b=life.tick.bind(life);life.tick=d=>{n++;b(d)};setTimeout(()=>r(n/3),3000)})`));
  } catch (e) { console.log('FAIL', e); bad++; }
  app.exit(bad ? 1 : 0);
});
