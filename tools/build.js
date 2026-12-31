// Makes dist/Bhondu-and-Badmas-windows.zip: unzip, double-click the exe, no installs needed.
const { packager } = require('@electron/packager');
const { execFileSync } = require('child_process');
const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const [dir] = await packager({
    dir: root, out: path.join(root, 'dist'), overwrite: true, platform: 'win32', arch: 'x64', asar: false,
    name: 'Bhondu and Badmas', icon: path.join(root, 'assets', 'icon.ico'),
    ignore: [/^\/dist/, /^\/test/, /^\/tools/, /^\/docs/, /^\/\.git/],
  });
  const zip = path.join(root, 'dist', 'Bhondu-and-Badmas-windows.zip');
  execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${dir}' -DestinationPath '${zip}' -Force`], { stdio: 'inherit' });
  console.log(zip);
})().catch(e => { console.error(e); process.exit(1); });
