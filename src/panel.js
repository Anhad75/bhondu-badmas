const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let now = null, listening = false;

function show(s) {
  now = s;
  $('#shown').checked = s.shown; $('#login').checked = s.login;
  $('#hint').textContent = s.shortcut ? `${s.shortcutText} hides or shows them anytime` : 'No free shortcut found. Pick one below.';
  $$('[data-set]').forEach(e => { e.checked = s.settings[e.dataset.set]; });
  $$('.seg').forEach(g => [...g.children].forEach(b => { b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', b.dataset.v === s.settings[g.dataset.key]); }));
  $('#size').value = s.settings.size; $('#sizeout').textContent = Math.round(s.settings.size * 100) + '%';
  if (!listening) $('#key').textContent = s.shortcutText || 'Choose keys';
  $('#keynote').textContent = s.settings.shortcut && s.settings.shortcut !== s.shortcut ? 'Another app uses those keys, so this one is active.' : '';
  $('#loginlabel').textContent = s.mac ? 'Open when I log in' : 'Start with Windows';
  $('#version').textContent = 'Version ' + s.version;
  if (!$('#scenes').children.length) for (const [what, label] of s.scenes) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => desktop.scene(what); $('#scenes').append(b); }
}
$('#shown').onchange = e => desktop.show(e.target.checked);
$('#login').onchange = e => desktop.login(e.target.checked);
$('#quit').onclick = () => desktop.quit();
$('#size').oninput = e => { $('#sizeout').textContent = Math.round(e.target.value * 100) + '%'; };
$('#size').onchange = e => desktop.set({ size: +e.target.value });
$$('[data-set]').forEach(e => { e.onchange = () => desktop.set({ [e.dataset.set]: e.checked }); });
$$('.seg button').forEach(b => { b.onclick = () => desktop.set({ [b.parentNode.dataset.key]: b.dataset.v }); });

$('#key').onclick = () => { listening = true; $('#key').classList.add('listening'); $('#key').textContent = 'Press new keys'; };
const stop = () => { listening = false; $('#key').classList.remove('listening'); if (now) show(now); };
$('#key').onblur = stop;
addEventListener('keydown', e => {
  if (!listening) return;
  e.preventDefault();
  if (e.key === 'Escape') return stop();
  const letter = /^(?:Key|Digit)(.)$/.exec(e.code); if (!letter) return;
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && (now.mac ? 'Command' : 'Super')].filter(Boolean);
  if (mods.length < 2) { $('#key').textContent = 'Use 2 keys + a letter'; return; }
  listening = false; $('#key').classList.remove('listening'); desktop.set({ shortcut: [...mods, letter[1]].join('+') });
});

// the two of them, breathing forehead to forehead
const pics = {}; for (const n of ['bhondu', 'badmas']) { pics[n] = new Image(); pics[n].src = `../assets/${n}-lean.webp`; }
const g = $('#pair').getContext('2d'); let f = 0;
function draw() {
  g.clearRect(0, 0, 380, 190);
  for (const [n, x, flip] of [['bhondu', 118, 1], ['badmas', 262, -1]]) {
    const c = CLIPS[n].lean, i = f % c.n; if (!pics[n].complete) continue;
    g.save(); g.translate(x, 184); g.scale(flip * .72, .72); g.drawImage(pics[n], i % c.cols * c.w, Math.floor(i / c.cols) * c.h, c.w, c.h, -c.ax, -c.ay, c.w, c.h); g.restore();
  }
  f++;
}
setInterval(() => { if (!document.hidden) draw(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 60000 : 110);
desktop.onState(show); desktop.state().then(show);
