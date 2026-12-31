// What people can change, with safe limits. Unknown or broken values fall back to the default.
const DEFAULTS = { size: 1, energy: 'normal', temper: 'sometimes', climb: true, emotes: true, fade: true, shadows: true, shortcut: '' };
const CHOICES = { energy: ['calm', 'normal', 'playful'], temper: ['never', 'sometimes', 'often'] };

function clean(raw) {
  const s = { ...DEFAULTS };
  if (!raw || typeof raw !== 'object') return s;
  if (Number.isFinite(raw.size)) s.size = Math.min(1.6, Math.max(.6, raw.size));
  for (const k of Object.keys(CHOICES)) if (CHOICES[k].includes(raw[k])) s[k] = raw[k];
  for (const k of ['climb', 'emotes', 'fade', 'shadows']) if (typeof raw[k] === 'boolean') s[k] = raw[k];
  if (typeof raw.shortcut === 'string' && raw.shortcut.length < 40 && /^(?:(?:Control|Alt|Shift|Command|Super)\+){1,4}[A-Z0-9]$/.test(raw.shortcut)) s.shortcut = raw.shortcut;
  return s;
}
module.exports = { DEFAULTS, clean };
