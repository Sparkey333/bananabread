#!/usr/bin/env node
const path = require('path');
const { runAutomationCycle } = require('./automate-core');

const ROOT = path.resolve(__dirname, '..');
const REPO = path.resolve(ROOT, '..');

const result = runAutomationCycle({
  projectsFile: path.join(ROOT, 'data', 'projects.json'),
  stateFile: path.join(ROOT, 'data', 'runtime-state.json'),
  repoRoot: REPO,
});

console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
