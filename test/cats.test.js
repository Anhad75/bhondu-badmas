const test = require('node:test');
const assert = require('node:assert');
const { buildPlatforms, below } = require('../src/world');
const { Life } = require('../src/cats');

const work = { x: 0, y: 0, w: 1536, h: 816 };
const A = { id: 'a', x: 200, y: 400, w: 500, h: 300 }, B = { id: 'b', x: 800, y: 250, w: 500, h: 400 }, MAX = { id: 'm', x: -4, y: -4, w: 1544, h: 824 };
const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const run = (l, secs, each) => { for (let i = 0; i < secs * 30; i++) { l.tick(1 / 30); each && each(i); } };

test('window tops become ledges, and covered parts do not', () => {
  const cover = { id: 'c', x: 300, y: 350, w: 200, h: 200 };
  const p = buildPlatforms(work, [cover, A], 112).filter(q => q.id === 'a');
  assert.deepEqual(p.map(q => [q.x1, q.x2]), [[500, 700]]);
});
test('a maximized window gives a shelf that keeps the cat on screen', () => {
  const p = buildPlatforms(work, [MAX], 112).find(q => q.id === 'm');
  assert.ok(p.y >= 112 && p.x1 === 0 && p.x2 === 1536);
});
test('a falling cat lands on the nearest ledge below', () => {
  const p = buildPlatforms(work, [A, B], 112);
  assert.equal(below(p, 300, 100).id, 'a'); assert.equal(below(p, 300, 500).id, 'floor');
});
test('cats climb up to a window, and move from app to app', () => {
  const l = new Life(work, { random: seeded(1) }); l.setWindows(work, [A, B]);
  const c = l.badmas;
  for (const id of ['a', 'b', 'floor', 'b', 'a']) { l.scene = l.go(c, id, id === 'b' ? 1000 : 400); let n = 0; while (l.scene && n++ < 3000) { l.dt = 1 / 30; if (l.scene.next().done) l.scene = null; } assert.equal(c.plat, id); }
});
test('they fall when the window closes and ride along when it moves', () => {
  const l = new Life(work, { random: seeded(2) }); l.setWindows(work, [A]);
  Object.assign(l.bhondu, { x: 400, y: 400, plat: 'a' });
  l.setWindows(work, [{ ...A, x: 260, y: 380 }]); assert.deepEqual([l.bhondu.x, l.bhondu.y], [460, 380]);
  l.setWindows(work, []); assert.ok(l.bhondu.falling); run(l, 2); assert.equal(l.bhondu.y, 816);
});
for (const scene of ['rest', 'wander', 'climb', 'love', 'care', 'miss', 'chase', 'angry', 'eat', 'sleep', 'reunite']) {
  test(`the "${scene}" scene finishes from many starting points`, () => {
    for (let s = 0; s < 40; s++) {
      const l = new Life(work, { random: seeded(s * 77 + 5), scale: [.8, 1, 1.3][s % 3] }); l.setWindows(work, s % 4 ? [A, B] : [MAX]);
      l.scene = l[scene](); const mine = l.scene; let n = 0;
      while (l.scene === mine && n++ < 30 * 400) l.tick(1 / 30);
      assert.notEqual(l.scene, mine, `seed ${s} got stuck`);
    }
  });
}
test('hours of life with windows moving: always on screen, never stuck, every scene happens', () => {
  const seen = new Set(), clips = new Set();
  for (let s = 1; s <= 6; s++) {
    const r = seeded(s * 991), l = new Life(work, { random: r }); let still = 0, was = '', win = [A, B];
    run(l, 3600, i => {
      if (i % 600 === 0) { const n = r(); win = n < .2 ? [] : n < .4 ? [MAX] : [A, B].map(w => ({ ...w, x: w.x + Math.round(r() * 300 - 150), y: 150 + Math.round(r() * 450) })); l.setWindows(work, win); }
      seen.add(l.sceneName); l.cats.forEach(c => clips.add(c.clip)); l.hearts.length = 0;
      for (const c of l.cats) assert.ok(c.x >= -5 && c.x <= 1541 && c.y >= 0 && c.y <= 817, `${c.name} left the screen in ${l.sceneName}: ${c.x},${c.y}`);
      still = l.sceneName === was ? still + 1 : 0; was = l.sceneName; assert.ok(still < 30 * 400, 'stuck in ' + was);
    });
  }
  for (const x of ['rest', 'wander', 'climb', 'love', 'care', 'miss', 'chase', 'angry', 'eat', 'sleep']) assert.ok(seen.has(x), x);
  for (const x of ['sit', 'walk', 'run', 'hiss', 'sleep', 'eat', 'lick', 'pet', 'rub', 'grumpy', 'groomed', 'petted', 'lean', 'sitdown', 'liedown']) assert.ok(clips.has(x), x);
});
test('licking always has someone being licked, close enough to touch', () => {
  const l = new Life(work, { random: seeded(9) }); l.setWindows(work, [A, B]); let n = 0;
  run(l, 7200, () => {
    const [a, b] = l.cats; for (const [x, y] of [[a, b], [b, a]]) if (x.clip === 'lick' && y.clip === 'groomed') { n++; const d = Math.abs(x.x - y.x); assert.ok(d > 70 && d < 100, 'gap ' + d); assert.equal(x.face, -y.face); }
  }); assert.ok(n > 100);
});
test('she never gets mad when that is switched off', () => {
  const l = new Life(work, { random: seeded(4), temper: 'never' }); run(l, 7200, () => assert.notEqual(l.sceneName, 'angry'));
});
test('broken settings fall back to safe ones', () => {
  const { clean, DEFAULTS } = require('../src/settings');
  assert.deepEqual(clean({ size: 'big', energy: 'x', climb: 1, shortcut: 'rm -rf' }), DEFAULTS); assert.equal(clean({ size: 99 }).size, 1.6); assert.equal(clean({ shortcut: 'Control+Alt+M' }).shortcut, 'Control+Alt+M');
});
test('a normal window near the top of a big screen can still be climbed', () => {
  const p = buildPlatforms({ x: 0, y: 25, w: 1920, h: 963 }, [{ id: 't', x: 213, y: 75, w: 661, h: 433 }], 112).find(q => q.id === 't');
  assert.ok(p && p.y - 112 >= 25);
});
test('Bhondu never leaves her: they stay close, and find each other fast after a fall', () => {
  let near = 0, all = 0, longest = 0;
  for (let s = 1; s <= 5; s++) {
    const l = new Life(work, { random: seeded(s * 313), energy: ['calm', 'normal', 'playful'][s % 3] }); l.setWindows(work, [A, B]); let alone = 0;
    run(l, 3600, i => {
      if (i % 5400 === 5399) l.setWindows(work, i % 10800 === 5399 ? [B] : [A, B]);
      const d = Math.hypot(l.bhondu.x - l.badmas.x, l.bhondu.y - l.badmas.y); all++; if (d < 200) { near++; alone = 0; } else longest = Math.max(longest, ++alone / 30);
    });
  }
  console.log(`close ${(near / all * 100).toFixed(1)}% of the time, longest apart ${longest.toFixed(1)}s`);
  assert.ok(near / all > .9); assert.ok(longest < 25);
});
