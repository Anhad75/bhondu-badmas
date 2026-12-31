// Makes the download for the computer you run it on (Windows, or a Mac with an Apple or Intel chip).
const { packager } = require('@electron/packager');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..'), assets = path.join(root, 'assets'), dist = path.join(root, 'dist');
const run = (cmd, ...args) => execFileSync(cmd, args, { stdio: 'inherit' });
const mac = process.platform === 'darwin';

function macIcon() {
  const set = path.join(dist, 'icon.iconset'); fs.mkdirSync(set, { recursive: true });
  for (const n of [16, 32, 128, 256]) {
    run('sips', '-z', String(n), String(n), path.join(assets, 'icon.png'), '--out', path.join(set, `icon_${n}x${n}.png`));
    if (n > 16) run('sips', '-z', String(n), String(n), path.join(assets, 'icon.png'), '--out', path.join(set, `icon_${n / 2}x${n / 2}@2x.png`));
  }
  run('iconutil', '-c', 'icns', set, '-o', path.join(dist, 'icon.icns')); return path.join(dist, 'icon.icns');
}
(async () => {
  const [dir] = await packager({
    dir: root, out: dist, overwrite: true, platform: process.platform, arch: process.arch, asar: false,
    name: 'Bhondu and Badmas', icon: mac ? macIcon() : path.join(assets, 'icon.ico'),
    appBundleId: 'io.github.anhad75.bhondu-badmas', extendInfo: { LSUIElement: true },   // lives in the menu bar, not the Dock
    ignore: [/^\/dist/, /^\/test/, /^\/tools/, /^\/docs/, /^\/\.git/],
  });
  const zip = path.join(dist, `Bhondu-and-Badmas-${mac ? (process.arch === 'arm64' ? 'mac-apple-chip' : 'mac-intel') : 'windows'}.zip`);
  fs.rmSync(zip, { force: true });
  if (mac) {
    const bundle = path.join(dir, 'Bhondu and Badmas.app');
    run('codesign', '--force', '--deep', '--sign', '-', bundle); run('codesign', '--verify', '--deep', '--strict', bundle);
    run('ditto', '-c', '-k', '--keepParent', bundle, zip);
  } else run('powershell', '-NoProfile', '-Command', `Compress-Archive -Path '${dir}' -DestinationPath '${zip}'`);
  console.log(zip);
})().catch(e => { console.error(e); process.exit(1); });
