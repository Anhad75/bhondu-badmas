// Asks Windows where the open windows are, so the cats can walk on them.
// Only positions are read: never titles, contents or keystrokes.
const koffi = require('koffi');
const user32 = koffi.load('user32.dll');
const dwm = koffi.load('dwmapi.dll');
const RECT = koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' });

const GetTopWindow = user32.func('intptr __stdcall GetTopWindow(intptr h)');
const GetWindow = user32.func('intptr __stdcall GetWindow(intptr h, uint cmd)');
const IsWindowVisible = user32.func('int __stdcall IsWindowVisible(intptr h)');
const IsIconic = user32.func('int __stdcall IsIconic(intptr h)');
const IsZoomed = user32.func('int __stdcall IsZoomed(intptr h)');
const GetForegroundWindow = user32.func('intptr __stdcall GetForegroundWindow()');
const GetWindowLongW = user32.func('long __stdcall GetWindowLongW(intptr h, int index)');
const GetClassNameW = user32.func('int __stdcall GetClassNameW(intptr h, _Out_ uint16_t *buf, int n)');
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr h, _Out_ uint32 *pid)');
const frameOf = dwm.func('long __stdcall DwmGetWindowAttribute(intptr h, uint attr, _Out_ RECT *r, uint size)');
const cloakOf = dwm.func('DwmGetWindowAttribute', 'long', ['intptr', 'uint', koffi.out(koffi.pointer('int')), 'uint']);

const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow']);
function classOf(h) { const b = new Uint16Array(64); const n = GetClassNameW(h, b, 64); return String.fromCharCode(...b.subarray(0, n)); }
function rectOf(h) {
  const r = {};
  if (frameOf(h, 9, r, 16) !== 0) return null;
  return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top };
}

// Front-most first, in physical pixels.
function listWindows() {
  const out = [];
  let h = GetTopWindow(0);
  for (let i = 0; h && i < 3000; i++, h = GetWindow(h, 2)) {
    if (!IsWindowVisible(h) || IsIconic(h)) continue;
    if (GetWindowLongW(h, -20) & (0x80 | 0x20)) continue;               // tool windows and click-through overlays
    const pid = [0]; GetWindowThreadProcessId(h, pid);
    if (pid[0] === process.pid) continue;
    const cloaked = [0]; cloakOf(h, 14, cloaked, 4);
    if (cloaked[0]) continue;                                            // hidden store apps, other virtual desktops
    const rect = rectOf(h);
    if (!rect || rect.width < 200 || rect.height < 120 || SHELL.has(classOf(h))) continue;
    out.push({ id: String(h), rect, max: !!IsZoomed(h) });
  }
  return out;
}

// True while a game, video or slideshow fills the given screen (physical pixels).
function fullscreenOn(screenRect) {
  const h = GetForegroundWindow();
  if (!h || SHELL.has(classOf(h))) return false;
  const pid = [0]; GetWindowThreadProcessId(h, pid);
  if (pid[0] === process.pid) return false;
  const r = rectOf(h);
  return !!r && r.x <= screenRect.x && r.y <= screenRect.y &&
    r.x + r.width >= screenRect.x + screenRect.width && r.y + r.height >= screenRect.y + screenRect.height;
}

module.exports = { listWindows, fullscreenOn };
