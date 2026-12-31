// Draws the cats, their house and their food at 30 frames a second.
const PX = .5;                         // pictures are rendered at twice their on-screen size
const make = (tag, cls, z) => { const e = document.createElement(tag); e.className = cls; e.style.zIndex = z; document.body.append(e); return e; };
const place = (e, x, y, extra = '') => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${extra}`; };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('missing ' + src)); i.src = src; });

let life = null, running = false, cursor = { x: -999, y: -999 }, before = 0;
const sheets = {}, views = {}, props = {};

function view(name, z) {
  return { shadow: make('div', 'shadow fade', 1), box: make('canvas', 'fade', z), emote: make('div', 'emote', 9), key: '' };
}
function drawCat(cat) {
  // inside the house they stand on its floor, a little higher than the screen's
  const h = life.house, inside = h && !cat.air && !cat.falling && cat.plat === 'floor' ? Math.max(0, Math.min(1, (128 * life.scale - Math.abs(cat.x - h.x)) / 24)) * h.show : 0;
  const y = cat.y - 21 * life.scale * inside;
  const v = views[cat.name], c = CLIPS[cat.name][cat.clip], s = life.scale * PX;
  let f = Math.floor(cat.t * c.fps); f = cat.clip === 'hiss' ? Math.min(f, c.n - 1) : f % c.n;
  const key = cat.clip + f;
  if (key !== v.key) {
    v.key = key;
    if (v.box.width !== c.w || v.box.height !== c.h) { v.box.width = c.w; v.box.height = c.h; }
    const g = v.box.getContext('2d'); g.clearRect(0, 0, c.w, c.h);
    g.drawImage(sheets[cat.name][cat.clip], (f % c.cols) * c.w, Math.floor(f / c.cols) * c.h, c.w, c.h, 0, 0, c.w, c.h);
  }
  v.box.style.transformOrigin = `${c.ax}px ${c.ay}px`;
  place(v.box, cat.x - c.ax, y - c.ay, `rotate(${cat.rot.toFixed(1)}deg) scale(${s * cat.face},${s})`);
  // go see-through when the mouse is here, so she never hides what you are reading
  const near = Math.abs(cursor.x - cat.x) < 95 * life.scale && cursor.y > cat.y - 135 * life.scale && cursor.y < cat.y + 25;
  v.box.style.opacity = near ? .18 : 1;
  const onGround = !cat.air && !cat.falling, w = (cat.clip === 'sit' || cat.clip === 'pet' || cat.clip === 'grumpy' ? 84 : 112) * life.scale;
  v.shadow.style.width = w + 'px'; v.shadow.style.height = 14 * life.scale + 'px'; v.shadow.style.opacity = onGround ? (near ? .15 : .8) : 0;
  place(v.shadow, cat.x - w / 2 - 6 * cat.face, y - 9 * life.scale);
  const say = cat.emote ? cat.emote.what : ''; if (v.emote.textContent !== say) v.emote.textContent = say;
  place(v.emote, cat.x + cat.face * 22 * life.scale - 11, y - (cat.clip === 'sleep' ? 82 : 134) * life.scale);
}
function drawProp(e, o, w, h, ground) {
  e.style.display = o ? '' : 'none'; if (!o) return;
  const s = life.scale, k = o.show * (2 - o.show); e.style.width = w * s + 'px'; e.style.height = h * s + 'px'; e.style.transformOrigin = '50% 100%';
  e.style.opacity = o.show; place(e, o.x - w * s / 2, o.y - h * s + ground * s, `scale(${.7 + .3 * k})`);
}
function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (now - before < 31) return;
  const dt = Math.min((now - before) / 1000, .1); before = now;
  if (!life) return;
  life.tick(dt); life.cats.forEach(drawCat);
  drawProp(props.house, life.house, 287, 197, 2); drawProp(props.front, life.house, 287, 197, 2);
  drawProp(props.full, life.bowl && life.bowl.full ? life.bowl : null, 62, 39, 8); drawProp(props.empty, life.bowl && !life.bowl.full ? life.bowl : null, 62, 39, 8);
  for (const h of life.hearts.splice(0)) { const e = make('div', 'heart', 9); e.textContent = '❤️'; place(e, h.x - 10, h.y); e.onanimationend = () => e.remove(); }
}

desktop.onWorld(s => {
  if (!life || life.scale !== s.scale) life = new Life(s.work, { scale: s.scale });
  life.setWindows(s.work, s.windows);
});
desktop.onRunning(on => { if (on && !running) { running = true; before = performance.now(); requestAnimationFrame(frame); } else running = on; });
desktop.onCursor((x, y) => { cursor = { x, y }; });
desktop.onAsk(what => life && life.ask(what));

(async () => {
  for (const [name, z] of [['bhondu', 4], ['badmas', 5]]) {
    sheets[name] = {};
    await Promise.all(Object.keys(CLIPS[name]).map(async k => { sheets[name][k] = await load(`../assets/${name}-${k}.webp`); }));
    views[name] = view(name, z);
  }
  for (const [k, file, z] of [['house', 'house', 2], ['front', 'house_front', 7], ['full', 'bowl_full', 6], ['empty', 'bowl_empty', 6]]) {
    props[k] = make('img', '', z); props[k].src = `../assets/${file}.webp`; props[k].style.display = 'none';
  }
  desktop.ready();
})();
