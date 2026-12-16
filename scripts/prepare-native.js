'use strict';
// Copies koffi's prebuilt Windows x64 binary to build/koffi so electron-builder
// can ship it as an extra resource (works when building on Linux/macOS too).
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const pkgDir = path.join(__dirname, '..', 'node_modules', '@koromix', 'koffi-win32-x64');
if (!fs.existsSync(pkgDir)) {
  const version = require('../node_modules/koffi/package.json').version;
  console.log(`Fetching @koromix/koffi-win32-x64@${version} ...`);
  execSync(`npm install --no-save --force @koromix/koffi-win32-x64@${version}`, { stdio: 'inherit', cwd: path.join(__dirname, '..') });
}
const dest = path.join(__dirname, '..', 'build', 'koffi', 'win32_x64');
fs.mkdirSync(dest, { recursive: true });
fs.copyFileSync(path.join(pkgDir, 'win32_x64', 'koffi.node'), path.join(dest, 'koffi.node'));
console.log('koffi.node staged in build/koffi/win32_x64');
