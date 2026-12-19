'use strict';
// Copies koffi's prebuilt native binaries to build/koffi/<triplet>/koffi.node so
// electron-builder can ship them as extra resources (koffi looks for
// <resources>/koffi/<triplet>/koffi.node). Works when building on any OS.
//   node scripts/prepare-native.js            -> win32_x64 (default)
//   node scripts/prepare-native.js darwin_arm64 darwin_x64
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const version = require('../node_modules/koffi/package.json').version;
const triplets = process.argv.slice(2).length ? process.argv.slice(2) : ['win32_x64'];

for (const t of triplets) {
  const pkg = `@koromix/koffi-${t.replace('_', '-')}`;
  const pkgDir = path.join(root, 'node_modules', ...pkg.split('/'));
  if (!fs.existsSync(path.join(pkgDir, t, 'koffi.node'))) {
    console.log(`Fetching ${pkg}@${version} ...`);
    execSync(`npm install --no-save --force --ignore-scripts ${pkg}@${version}`, { stdio: 'inherit', cwd: root });
  }
  const dest = path.join(root, 'build', 'koffi', t);
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(path.join(pkgDir, t, 'koffi.node'), path.join(dest, 'koffi.node'));
  console.log(`koffi.node staged in build/koffi/${t}`);
}
