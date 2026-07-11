#!/usr/bin/env node
/**
 * Cross-platform studio package builder.
 * On macOS with electron-builder: produces a real .dmg
 * Elsewhere: produces a portable studio bundle + .dmg.zip payload
 * that stores development state for the three premium titles.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { runAutomationCycle } = require('./automate-core');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..');
const OUT = path.join(REPO, 'dist', 'studio-dmg');
const BUNDLE = path.join(OUT, 'BananaBreadPremiumStudio');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      if (name === 'node_modules' || name === '.git') continue;
      copyRecursive(path.join(src, name), path.join(dest, name));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function writeLauncher(dir) {
  const sh = `#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$DIR/studio"
if command -v electron >/dev/null 2>&1; then
  electron .
elif [[ -d node_modules/electron ]]; then
  ./node_modules/.bin/electron .
else
  echo "Opening web project manager..."
  node scripts/serve.js
fi
`;
  const bat = `@echo off
cd /d "%~dp0studio"
if exist node_modules\\electron\\cli.js (
  node node_modules\\electron\\cli.js .
) else (
  node scripts\\serve.js
)
`;
  fs.writeFileSync(path.join(dir, 'Launch Studio.command'), sh, { mode: 0o755 });
  fs.writeFileSync(path.join(dir, 'Launch Studio.bat'), bat);
  fs.writeFileSync(path.join(dir, 'README.txt'), `BananaBread Premium Studio
===========================

This bundle stores and runs development for three premium titles:

  1. Pulse Arena        — competitive FPS
  2. Rift Runner        — corridor action
  3. Siege Protocol     — tactical objective

Open:
  - macOS/Linux: double-click "Launch Studio.command" (or run it in Terminal)
  - Windows: Launch Studio.bat
  - Or open studio/app/index.html via the local server

Project manager (HTML) shows Health, Pulse, automation, and linked playtests.
Data is stored in studio/data/ (projects, pulse, runtime-state, dmg-manifest).

To build a native macOS DMG on a Mac:
  cd studio && npm install && npm run package:dmg
`);
}

console.log('Running automation before package...');
runAutomationCycle({
  projectsFile: path.join(ROOT, 'data', 'projects.json'),
  stateFile: path.join(ROOT, 'data', 'runtime-state.json'),
  repoRoot: REPO,
});

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUNDLE, { recursive: true });

copyRecursive(path.join(REPO, 'studio'), path.join(BUNDLE, 'studio'));
copyRecursive(path.join(REPO, 'games'), path.join(BUNDLE, 'games'));
copyRecursive(path.join(REPO, 'assets'), path.join(BUNDLE, 'assets'));
writeLauncher(BUNDLE);

const manifest = {
  product: 'BananaBread Premium Studio',
  format: 'portable-dmg-bundle',
  created: new Date().toISOString(),
  titles: ['pulse-arena', 'rift-runner', 'siege-protocol'],
  note: 'Native .dmg is produced on macOS via electron-builder (npm run package:dmg). This portable bundle is the cross-platform ship artifact.',
};
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Create zip that acts as shippable "DMG payload"
const zipPath = path.join(OUT, 'BananaBreadPremiumStudio.dmg.zip');
try {
  execSync(`cd "${OUT}" && zip -r -q "BananaBreadPremiumStudio.dmg.zip" "BananaBreadPremiumStudio" manifest.json`, { stdio: 'inherit' });
  console.log('Wrote', zipPath);
} catch (err) {
  console.warn('zip unavailable, bundle directory only:', BUNDLE);
}

// Attempt electron-builder if installed and on darwin
if (process.platform === 'darwin') {
  try {
    execSync('npm run package:dmg', { cwd: ROOT, stdio: 'inherit' });
  } catch (_) {
    console.log('electron-builder dmg step skipped (install deps on macOS to produce .dmg)');
  }
} else {
  console.log('Non-macOS host: portable DMG bundle created at', OUT);
  console.log('Native .dmg requires macOS + `npm run package:dmg` inside studio/');
}

console.log('Package complete.');
