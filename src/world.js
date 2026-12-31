// Works out which edges on the screen a cat can stand on.
(function (root) {
  const SHELF = 118;      // on a maximized window she walks under the tabs/toolbar instead of off the screen
  const MIN = 130;        // shortest ledge worth standing on

  // Cut the parts of [a,b] at height y that windows in front are covering.
  function visible(a, b, y, above) {
    let parts = [[a, b]];
    for (const w of above) {
      if (y < w.y - 2 || y > w.y + w.h) continue;
      parts = parts.flatMap(([p, q]) => {
        if (w.x >= q || w.x + w.w <= p) return [[p, q]];
        return [[p, w.x], [w.x + w.w, q]].filter(([m, n]) => n - m > 0);
      });
    }
    return parts;
  }

  function buildPlatforms(work, windows, catHeight) {
    const floor = work.y + work.h, right = work.x + work.w;
    const list = [{ id: 'floor', x1: work.x, x2: right, y: floor }];
    windows.forEach((w, i) => {
      let y = w.y;
      if (y < work.y + catHeight) {
        if (w.w < work.w * .5 || w.h < work.h * .5) return;
        y = Math.max(w.y, work.y) + SHELF;
      }
      if (y > floor - 60) return;
      for (const [x1, x2] of visible(Math.max(w.x, work.x), Math.min(w.x + w.w, right), y, windows.slice(0, i))) {
        if (x2 - x1 >= MIN) list.push({ id: w.id, x1, x2, y });
      }
    });
    return list;
  }

  // The ledge a cat at (x, y) would land on when dropping straight down.
  function below(platforms, x, y) {
    let best = null;
    for (const p of platforms) if (x >= p.x1 && x <= p.x2 && p.y >= y - 1 && (!best || p.y < best.y)) best = p;
    return best;
  }

  const api = { buildPlatforms, below };
  if (typeof module !== 'undefined') module.exports = api; else root.World = api;
})(this);
