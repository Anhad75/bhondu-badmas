// Asks macOS where the open windows are, so the cats can walk on them.
// Only positions are read, which needs no special permission: never titles or contents.
const koffi = require('koffi');
const cg = koffi.load('/System/Library/Frameworks/CoreGraphics.framework/CoreGraphics');
const cf = koffi.load('/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation');
const CGRect = koffi.struct('CGRect', { x: 'double', y: 'double', width: 'double', height: 'double' });

const copyList = cg.func('intptr CGWindowListCopyWindowInfo(uint32 option, uint32 relativeTo)');
const toRect = cg.func('bool CGRectMakeWithDictionaryRepresentation(intptr dict, _Out_ CGRect *rect)');
const count = cf.func('long CFArrayGetCount(intptr array)');
const at = cf.func('intptr CFArrayGetValueAtIndex(intptr array, long i)');
const get = cf.func('intptr CFDictionaryGetValue(intptr dict, intptr key)');
const number = cf.func('bool CFNumberGetValue(intptr number, long type, _Out_ double *value)');
const release = cf.func('void CFRelease(intptr ref)');
const string = cf.func('intptr CFStringCreateWithCString(intptr alloc, const char *text, uint32 encoding)');

const key = Object.fromEntries(['kCGWindowNumber', 'kCGWindowLayer', 'kCGWindowOwnerPID', 'kCGWindowAlpha', 'kCGWindowBounds'].map(k => [k, string(0, k, 0x08000100)]));
const num = (dict, k) => { const v = get(dict, key[k]), out = [0]; return v && number(v, 13, out) ? out[0] : 0; };

function all() {
  const list = copyList(1 | 16, 0), out = [];        // on screen only, without the desktop itself
  if (!list) return out;
  try {
    for (let i = 0, n = count(list); i < n; i++) {
      const d = at(list, i), rect = {};
      if (num(d, 'kCGWindowLayer') !== 0 || num(d, 'kCGWindowOwnerPID') === process.pid || num(d, 'kCGWindowAlpha') < .1) continue;
      const b = get(d, key.kCGWindowBounds);
      if (!b || !toRect(b, rect)) continue;
      out.push({ id: String(num(d, 'kCGWindowNumber')), rect });
    }
  } finally { release(list); }
  return out;
}

const listWindows = () => all().filter(w => w.rect.width >= 200 && w.rect.height >= 120);

// A full-screen app on a Mac covers the whole screen, menu bar included.
const fullscreenOn = s => { const w = listWindows()[0]; return !!w && w.rect.x <= s.x && w.rect.y <= s.y && w.rect.x + w.rect.width >= s.x + s.width && w.rect.y + w.rect.height >= s.y + s.height; };

module.exports = { listWindows, fullscreenOn };
