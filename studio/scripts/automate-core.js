const fs = require('fs');
const path = require('path');

function runAutomationCycle({ projectsFile, stateFile, repoRoot }) {
  const started = new Date().toISOString();
  const projects = JSON.parse(fs.readFileSync(projectsFile, 'utf8'));
  const checks = [];

  for (const project of projects.projects) {
    const entry = path.join(repoRoot, project.entry || path.join('games', project.id, 'index.html'));
    const exists = fs.existsSync(entry);
    checks.push({ id: project.id, entry, exists });
    if (exists) {
      project.health = Math.min(100, (project.health || 90) + 1);
      project.pulse = Math.min(100, (project.pulse || 85) + 1);
      if (project.progress < 98) project.progress = Math.min(98, (project.progress || 80) + 1);
      const openTask = (project.tasks || []).find((t) => t.status === 'todo');
      if (openTask) openTask.status = 'in_progress';
    }
  }

  projects.studio = projects.studio || {};
  projects.studio.updated = started;
  projects.studio.lastAutomation = started;

  fs.writeFileSync(projectsFile, JSON.stringify(projects, null, 2));

  const pulseDir = path.join(path.dirname(projectsFile), 'pulse');
  if (!fs.existsSync(pulseDir)) fs.mkdirSync(pulseDir, { recursive: true });

  const report = {
    ok: checks.every((c) => c.exists),
    started,
    finished: new Date().toISOString(),
    checks,
    averages: {
      health: Math.round(projects.projects.reduce((s, p) => s + p.health, 0) / projects.projects.length),
      pulse: Math.round(projects.projects.reduce((s, p) => s + p.pulse, 0) / projects.projects.length),
      progress: Math.round(projects.projects.reduce((s, p) => s + p.progress, 0) / projects.projects.length),
    },
  };

  fs.writeFileSync(path.join(pulseDir, 'automation-report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(stateFile, JSON.stringify({
    updated: report.finished,
    health: report.averages.health,
    pulse: report.averages.pulse,
    automation: report,
  }, null, 2));

  // Manifest used by DMG / package scripts
  const manifest = {
    name: 'BananaBread Premium Studio',
    version: projects.studio.version || '1.0.0',
    generated: report.finished,
    titles: projects.projects.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      price: p.price,
      status: p.status,
      health: p.health,
      pulse: p.pulse,
    })),
  };
  fs.writeFileSync(path.join(path.dirname(projectsFile), 'dmg-manifest.json'), JSON.stringify(manifest, null, 2));

  return report;
}

module.exports = { runAutomationCycle };
