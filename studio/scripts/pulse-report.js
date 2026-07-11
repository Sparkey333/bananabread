#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pulseDir = path.join(ROOT, 'data', 'pulse');
const projects = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'projects.json'), 'utf8'));

if (!fs.existsSync(pulseDir)) fs.mkdirSync(pulseDir, { recursive: true });

const report = {
  generated: new Date().toISOString(),
  studio: projects.studio?.name,
  titles: projects.projects.map((p) => ({
    id: p.id,
    name: p.name,
    health: p.health,
    pulse: p.pulse,
    progress: p.progress,
    sku: p.sku,
    price: p.price,
  })),
  healthAvg: Math.round(projects.projects.reduce((s, p) => s + p.health, 0) / projects.projects.length),
  pulseAvg: Math.round(projects.projects.reduce((s, p) => s + p.pulse, 0) / projects.projects.length),
};

fs.writeFileSync(path.join(pulseDir, 'latest.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
