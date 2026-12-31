// The cats' minds. Everything they do is a generator: each `yield` is one tick,
// so a scene can be dropped at any moment (a window closes under them, you press "Feed").
(function (root) {
  const W = typeof module !== 'undefined' ? require('./world') : root.World;
  const WALK = 60, RUN = 290, CLIMB = 95, GRAVITY = 1500;

  class Cat {
    constructor(name, x, y) {
      Object.assign(this, { name, x, y, face: 1, rot: 0, clip: 'sit', t: 0, plat: 'floor', air: false, falling: false, vy: 0, emote: null, z: 0, front: false, speed: 0 });
    }
    set(clip, back = false) { if (this.clip !== clip || this.back !== back) { this.clip = clip; this.back = back; this.t = 0; } }
    look(x) { if (Math.abs(x - this.x) > 1) this.face = x > this.x ? 1 : -1; }
  }

  class Life {
    constructor(work, { random = Math.random, scale = 1, energy = 'normal', temper = 'sometimes' } = {}) {
      this.energy = energy; this.temper = temper; this.random = random; this.scale = scale; this.work = work; this.windows = []; this.dt = 0;
      this.catHeight = 112 * scale;
      this.platforms = W.buildPlatforms(work, [], this.catHeight);
      const floor = work.y + work.h, cx = work.x + work.w * .62;
      this.bhondu = new Cat('bhondu', cx - 70 * scale, floor); this.badmas = new Cat('badmas', cx + 70 * scale, floor);
      this.badmas.face = -1; this.badmas.z = 1;
      this.bowl = null; this.house = null; this.hearts = [];
      this.hunger = .35; this.sleepy = .1; this.mad = 0;
      this.scene = null; this.sceneName = ''; this.wish = null; this.last = '';
    }
    get cats() { return [this.bhondu, this.badmas]; }
    rnd(a, b) { return a + (b - a) * this.random(); }
    chance(p) { return this.random() < p; }
    floorY() { return this.work.y + this.work.h; }
    heart(cat) { this.hearts.push({ x: cat.x + cat.face * 34 * this.scale, y: cat.y - 116 * this.scale }); }
    say(cat, what, secs = 2) { cat.emote = { what, left: secs }; }

    platformOf(cat) { return this.platforms.find(p => p.id === cat.plat && cat.x >= p.x1 - 3 && cat.x <= p.x2 + 3); }

    /* ---- called by the app ---- */
    setWindows(work, windows) {
      const before = new Map(this.windows.map(w => [w.id, w]));
      const ground = this.work; this.work = work; this.windows = windows;
      this.platforms = W.buildPlatforms(work, windows, this.catHeight);
      for (const c of this.cats) {
        if (c.air || c.falling) continue;
        const was = before.get(c.plat), now = windows.find(w => w.id === c.plat);
        if (was && now) c.x += now.x - was.x;                             // ride along when a window is dragged
        if (c.plat === 'floor' && ground !== work) c.x = clamp(c.x, work.x + 20, work.x + work.w - 20);
        const p = this.platformOf(c);
        if (p) c.y = p.y; else this.drop(c);
      }
    }
    ask(wish) { this.wish = wish; this.end(); }

    drop(c) {
      c.falling = true; c.vy = 0; c.rot = 0; c.plat = null; c.set('run'); c.x = clamp(c.x, this.work.x + 20, this.work.x + this.work.w - 20);
      this.end();                                                         // whatever they were doing is off
    }
    end() {
      this.scene = null;
      if (this.bowl) this.bowl.gone = true;
      if (this.house) this.house.gone = true;
      for (const c of this.cats) { if (c.air) { c.air = false; c.falling = true; c.vy = 0; c.rot = 0; c.plat = null; c.set('run'); } c.front = false; if (!c.falling) c.set('sit'); }
    }

    tick(dt) {
      this.dt = dt;
      this.hunger = Math.min(1, this.hunger + dt / 420); this.sleepy = Math.min(1, this.sleepy + dt / 540);
      for (const c of this.cats) {
        c.t += dt;
        if (c.emote && (c.emote.left -= dt) <= 0) c.emote = null;
        if (c.falling) {
          const from = c.y; c.vy = Math.min(c.vy + GRAVITY * dt, 1400);
          const land = W.below(this.platforms, c.x, Math.min(from, this.floorY()));
          c.y += c.vy * dt;
          if (land && c.y >= land.y) { c.y = land.y; c.plat = land.id; c.falling = false; c.set('sit'); }
        }
      }
      for (const k of ['bowl', 'house']) {
        const o = this[k]; if (!o) continue;
        o.show = clamp(o.show + (o.gone ? -dt : dt) * 2.2, 0, 1);
        if (o.gone && o.show === 0) this[k] = null;
      }
      if (this.cats.some(c => c.falling)) return;
      if (!this.scene) { this.sceneName = this.choose(); this.last = this.sceneName; this.scene = this[this.sceneName](); }
      if (this.scene.next().done) this.scene = null;
    }

    choose() {
      if (this.wish) { const w = this.wish; this.wish = null; return w; }
      if (this.hunger > .85) return 'eat';
      if (this.sleepy > .85) return 'sleep';
      const lively = { calm: .45, normal: 1, playful: 2 }[this.energy], cross = { never: 0, sometimes: 1.4, often: 5 }[this.temper];
      const options = { rest: 5 / lively, wander: 2.5 * lively, climb: 2.5 * lively, love: 2.2, care: 2.4, miss: cross ? 1.6 : 1.2, chase: 1.2 * lively, angry: cross };
      delete options[this.last];
      let r = this.random() * Object.values(options).reduce((a, b) => a + b, 0);
      for (const [name, w] of Object.entries(options)) if ((r -= w) <= 0) return name;
      return 'rest';
    }

    /* ---- small actions ---- */
    *wait(s) { while ((s -= this.dt) > 0) yield; }
    *act(c, clip, s) { c.set(clip); yield* this.wait(s); }
    // Move between standing, sitting and lying the way a cat does, instead of popping.
    *settle(c, clip) {
      const level = k => ['sleep', 'groomed'].includes(k) ? 2 : ['sit', 'pet', 'petted', 'lick', 'lean', 'grumpy'].includes(k) ? 1 : 0;
      for (let from = level(c.clip), to = level(clip); from !== to; from += Math.sign(to - from)) {
        const down = to > from, low = down ? from : from - 1; c.set(low ? 'liedown' : 'sitdown', !down); yield* this.wait(.45);
      }
      c.set(clip);
    }
    *pose(a, x, b, y, s) { yield* this.both(this.settle(a, x), this.settle(b, y)); a.t = b.t = 0; yield* this.wait(s); }
    *both(...gens) { let live = gens; while (live.length) { live = live.filter(g => !g.next().done); if (live.length) yield; } }

    *walk(c, x, fast) {
      const p = this.platformOf(c); if (!p) return;
      x = clamp(x, p.x1 + 18, p.x2 - 18); c.speed = .25;
      if (Math.abs(x - c.x) > 6 && !fast) yield* this.settle(c, 'walk');
      while (Math.abs(x - c.x) > 2) {
        const far = Math.abs(x - c.x), run = fast || far > 420;
        c.look(x); c.set(run && far > 40 ? 'run' : 'walk');
        c.speed = Math.min(1, c.speed + this.dt * 2.5);
        c.x += Math.sign(x - c.x) * Math.min(far, (c.clip === 'run' ? RUN : WALK) * c.speed * this.scale * this.dt);
        yield;
      }
    }
    *leap(c, x, p) {
      const x0 = c.x, y0 = c.y, d = Math.hypot(x - x0, p.y - y0), T = clamp(d / 620, .38, 1.1), up = 50 * this.scale + Math.max(0, y0 - p.y) * .25;
      c.look(x); c.set('run'); c.air = true; c.plat = null;
      for (let t = 0; t < T; t += this.dt) {
        const u = t / T; c.x = x0 + (x - x0) * u; c.y = y0 + (p.y - y0) * u * u * (y0 < p.y ? 1 : 0) + (y0 < p.y ? 0 : (p.y - y0) * u) - up * 4 * u * (1 - u) * (y0 < p.y ? .5 : 1);
        c.rot = (u - .5) * 34 * c.face; yield;
      }
      this.land(c, x, p);
    }
    land(c, x, p) {
      c.rot = 0; c.air = false; c.x = x; c.y = p.y; c.plat = p.id;
      const q = this.platformOf(c);                                       // it may have moved while we were in the air
      if (q) c.y = q.y; else this.drop(c);
    }
    // Climb the side of a window like a tree, then pull up onto its top edge.
    *scaleWall(c, p, left) {
      const edge = left ? p.x1 : p.x2, room = left ? edge - this.work.x : this.work.x + this.work.w - edge;
      const outside = room > 100 * this.scale, bodyLeft = left === outside;
      c.air = true; c.plat = null; c.x = edge + (outside ? 0 : left ? 12 : -12) * this.scale; c.face = bodyLeft ? 1 : -1; c.set('walk');
      while (c.y > p.y + 24) { c.rot = bodyLeft ? -90 : 90; c.y -= CLIMB * this.scale * this.dt; yield; }
      yield* this.leap(c, edge + (left ? 1 : -1) * 48 * this.scale, p);
    }
    *go(c, id, x, fast) {
      for (let hop = 0; hop < 8; hop++) {
        const here = this.platformOf(c), there = this.platforms.filter(p => p.id === id).sort((a, b) => gap(a, x) - gap(b, x))[0];
        if (!here || !there) return false;
        if (here === there) { yield* this.walk(c, x, fast); return true; }
        const near = clamp(c.x, there.x1 + 30, there.x2 - 30), over = clamp(near, here.x1 + 18, here.x2 - 18);
        if (there.y >= here.y - 1 || here.y - there.y < 210 * this.scale) {
          if (Math.abs(near - over) < 330 * this.scale) {
            if (there.y > here.y + 1 && near === c.x) {                   // straight below: use an edge, not the middle
              const e = c.x - here.x1 < here.x2 - c.x ? here.x1 + 18 : here.x2 - 18; yield* this.walk(c, e, fast);
              yield* this.leap(c, clamp(e + (e < (here.x1 + here.x2) / 2 ? -60 : 60) * this.scale, there.x1 + 20, there.x2 - 20), there);
            } else { yield* this.walk(c, over, fast); yield* this.leap(c, clamp(c.x + (near >= c.x ? 1 : -1) * 40 * this.scale, there.x1 + 20, there.x2 - 20), there); }
            continue;
          }
        }
        const left = Math.abs(c.x - there.x1) < Math.abs(c.x - there.x2), edge = left ? there.x1 : there.x2;
        if (there.y < here.y && edge >= here.x1 - 1 && edge <= here.x2 + 1) { yield* this.walk(c, edge, fast); yield* this.scaleWall(c, there, left); continue; }
        // no direct way: get down to the floor first
        const floor = this.platforms[0]; if (here === floor) return false;
        const e = c.x - here.x1 < here.x2 - c.x ? here.x1 + 18 : here.x2 - 18; yield* this.walk(c, e, fast);
        yield* this.leap(c, clamp(e + (e < (here.x1 + here.x2) / 2 ? -60 : 60) * this.scale, floor.x1 + 20, floor.x2 - 20), floor);
      }
      return false;
    }
    // Come and stand facing the other cat, `space` pixels away.
    *meet(c, other, space, fast) {
      const p = this.platformOf(other); if (!p) return false;
      space *= this.scale;
      let side = c.plat === other.plat && c.x > other.x ? 1 : -1;
      if (other.x + side * space < p.x1 + 18 || other.x + side * space > p.x2 - 18) side = -side;
      if (!(yield* this.go(c, p.id, other.x + side * space, fast))) return false;
      c.look(other.x); other.look(c.x); return Math.abs(c.x - other.x) < space + 30;
    }
    *kisses(c, n) { for (let i = 0; i < n; i++) { this.heart(c); yield* this.wait(.7); } }

    /* ---- scenes ---- */
    *rest() {
      const { bhondu: b, badmas: m } = this, s = this.rnd(12, 26);
      yield* this.both(this.settle(b, 'sit'), this.settle(m, 'sit'));
      yield* this.wait(s / 2); if (this.chance(.5)) b.look(m.x); if (this.chance(.5)) m.look(b.x); yield* this.wait(s / 2);
    }
    *stroll(c) {
      const p = this.platformOf(c); if (!p) return;
      yield* this.walk(c, this.rnd(p.x1 + 40, p.x2 - 40)); yield* this.act(c, 'sit', this.rnd(4, 9));
    }
    *wander() { yield* this.both(this.stroll(this.bhondu), (function* (l) { yield* l.wait(l.rnd(1, 4)); yield* l.stroll(l.badmas); })(this)); }
    *sitTogether(p) {
      const mid = this.rnd(p.x1 + 60 * this.scale, p.x2 - 60 * this.scale), first = this.chance(.5) ? this.cats : this.cats.reverse();
      yield* this.go(first[0], p.id, mid); first[0].set('sit');
      yield* this.wait(1); yield* this.meet(first[1], first[0], 84); first[1].set('sit');
      if (this.chance(.6)) yield* this.kisses(first[1], 2);
      yield* this.wait(this.rnd(10, 22));
    }
    *climb() {
      const other = this.platforms.filter(p => p.id !== this.badmas.plat || p.id !== this.bhondu.plat);
      const up = other.filter(p => p.id !== 'floor'), p = pick(this, up.length ? up : other);
      if (p) yield* this.sitTogether(p); else yield* this.wander();
    }
    // One licks the top of the other's head while they lie there with their eyes shut.
    *groom(a, b, secs) {
      if (!(yield* this.meet(a, b, 84))) return false;
      a.front = true; yield* this.pose(a, 'lick', b, 'groomed', secs / 2); this.heart(b); yield* this.wait(secs / 2); this.heart(b);
      a.front = false; yield* this.both(this.settle(a, 'sit'), this.settle(b, 'sit')); return true;
    }
    *patting(a, b, secs) {
      if (!(yield* this.meet(a, b, 82))) return false;
      a.front = true; yield* this.pose(a, 'pet', b, 'petted', secs); this.heart(b); a.front = false; a.set('sit'); b.set('sit'); return true;
    }
    // Sit forehead to forehead and just be there.
    *closeness(a, b, secs) {
      if (!(yield* this.meet(a, b, 74))) return false;
      yield* this.pose(a, 'lean', b, 'lean', 1); for (let i = 0; i < secs / 3; i++) { this.heart(i % 2 ? a : b); yield* this.wait(3); }
      a.set('sit'); b.set('sit'); return true;
    }
    *love() {
      const [a, b] = this.chance(.5) ? [this.bhondu, this.badmas] : [this.badmas, this.bhondu];
      if (!(yield* this.meet(a, b, 124))) return;
      yield* this.pose(a, 'rub', b, 'rub', .5); yield* this.kisses(a, 4);
      if (yield* this.closeness(a, b, this.rnd(6, 12))) if (this.chance(.5)) yield* this.care();
    }
    *care() {
      const { bhondu: b, badmas: m } = this;
      if (!(yield* this.groom(b, m, this.rnd(6, 11)))) return;
      if (this.chance(.6)) yield* this.patting(b, m, this.rnd(3, 5));
      if (this.chance(.45)) yield* this.groom(m, b, 5);
      yield* this.closeness(b, m, 6); yield* this.wait(3);
    }
    // She can't find him, goes looking, and lets him know what she thinks about that.
    *miss() {
      const { bhondu: b, badmas: m } = this;
      yield* this.both(this.stroll(b), (function* (l) { m.set('sit'); yield* l.wait(3); l.say(m, '?', 2.5); yield* l.wait(2); })(this));
      b.set('sit'); if (!(yield* this.meet(m, b, 128, true))) return;
      if (this.chance(.35)) { this.say(m, '💢', 2); yield* this.act(m, 'grumpy', 3); this.say(b, '…', 2); yield* this.wait(1.5); }
      yield* this.pose(m, 'rub', b, 'rub', .4); yield* this.kisses(m, 3); yield* this.closeness(m, b, 8);
    }
    *chase() {
      const [a, b] = this.chance(.5) ? [this.bhondu, this.badmas] : [this.badmas, this.bhondu];
      for (let i = 0; i < 2; i++) {
        const p = pick(this, this.platforms), x = this.rnd(p.x1 + 60, p.x2 - 60);
        yield* this.both(this.go(a, p.id, x, true), (function* (l) { yield* l.wait(.7); yield* l.go(b, p.id, x - 110 * l.scale, true); })(this));
      }
      a.set('sit'); b.set('sit'); a.look(b.x); b.look(a.x); this.heart(a); yield* this.wait(5);
    }
    // Badmas loses her temper; Bhondu keeps trying until she forgives him.
    *angry() {
      const { bhondu: b, badmas: m } = this; this.mad = 1;
      m.look(b.x); this.say(m, '💢', 3); yield* this.act(m, 'hiss', 2); m.set('grumpy');
      if (this.chance(.5)) { const p = pick(this, this.platforms); yield* this.go(m, p.id, this.rnd(p.x1 + 60, p.x2 - 60), true); m.set('grumpy'); }
      this.say(b, '!', 1.5); yield* this.act(b, 'sit', 2);
      for (let tries = 0; this.mad > 0 && tries < 4; tries++) {
        m.set('grumpy'); if (!(yield* this.meet(b, m, 135))) break;
        yield* this.act(b, 'sit', 1.2);
        if (tries < 2 && this.chance(.45)) {                              // not yet, Bhondu
          this.say(m, '💢', 2); yield* this.act(m, 'hiss', 2); m.set('grumpy');
          const p = this.platformOf(b); if (!p) break;
          yield* this.walk(b, b.x + Math.sign(b.x - m.x || 1) * 110 * this.scale); b.look(m.x); this.say(b, '…', 2.5); yield* this.act(b, 'sit', 3); continue;
        }
        if (!(yield* this.meet(b, m, 84))) break;
        b.front = true; yield* this.settle(b, 'pet'); yield* this.wait(3);        // she holds out for a bit
        m.set('petted'); this.heart(m); yield* this.wait(2); b.front = false; this.mad = 0;
        yield* this.groom(b, m, 6);
      }
      this.mad = 0; b.set('sit'); m.set('sit');
      if (this.hunger > .4 && this.chance(.5)) return yield* this.eat();
      yield* this.closeness(m, b, 8); yield* this.wait(3);
    }
    *eat() {
      const { bhondu: b, badmas: m, scale: s } = this, x = clamp(b.x, this.work.x + 170 * s, this.work.x + this.work.w - 170 * s);
      this.say(b, '🐟', 2.5); this.bowl = { x, y: this.floorY(), show: 0, full: true };
      const side = m.x < b.x ? 1 : -1;
      yield* this.both(this.go(b, 'floor', x + side * 66 * s), this.go(m, 'floor', x - side * 66 * s));
      b.look(x); m.look(x); b.set('sit'); yield* this.act(m, 'eat', 2.5);  // ladies first
      yield* this.act(b, 'eat', this.rnd(7, 11)); if (this.bowl) this.bowl.full = false;
      this.hunger = 0; b.set('sit'); m.set('sit'); yield* this.wait(1.5); this.heart(m); this.heart(b); yield* this.wait(1);
      if (this.bowl) this.bowl.gone = true; yield* this.wait(1);
    }
    *sleep() {
      const { bhondu: b, badmas: m, scale: s } = this, right = m.x > this.work.x + this.work.w / 2;
      const x = right ? this.work.x + this.work.w - 170 * s : this.work.x + 170 * s;
      this.say(m, '🥱', 2.5); yield* this.wait(1.5); this.house = { x, y: this.floorY(), show: 0 };
      yield* this.both(this.go(m, 'floor', x + 40 * s), (function* (l) { yield* l.wait(1.2); yield* l.go(b, 'floor', x - 44 * s); })(this));
      m.set('sit'); m.look(b.x); b.look(m.x); b.front = true;
      yield* this.settle(m, 'groomed'); yield* this.settle(b, 'lick'); b.t = m.t = 0; yield* this.wait(5);   // he licks her to sleep
      b.front = false; b.set('sit'); m.set('sleep'); this.heart(b); yield* this.wait(2); yield* this.settle(b, 'sleep');
      for (let i = this.rnd(6, 12); i > 0; i--) { this.say(m, '💤', 3); yield* this.wait(5); this.say(b, '💤', 3); yield* this.wait(5); }
      this.sleepy = 0; yield* this.both(this.settle(m, 'sit'), this.settle(b, 'sit')); yield* this.wait(2); this.heart(m);
      if (this.house) this.house.gone = true; yield* this.wait(1);
    }
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gap = (p, x) => x < p.x1 ? p.x1 - x : x > p.x2 ? x - p.x2 : 0;
  const pick = (l, list) => list[Math.floor(l.random() * list.length)];

  if (typeof module !== 'undefined') module.exports = { Life }; else root.Life = Life;
})(this);
