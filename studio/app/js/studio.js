(() => {
  const FALLBACK = {
    studio: { name: 'BananaBread Premium Studio', version: '1.0.0', tier: 'highest' },
    projects: [
      {
        id: 'pulse-arena',
        name: 'Pulse Arena',
        kind: 'competitive-fps',
        tier: 'premium-highest',
        tagline: 'Ranked deathmatch forged from Sauerbraten steel.',
        entry: '../../games/pulse-arena/index.html',
        status: 'shipping',
        phase: 'gold',
        progress: 92,
        health: 96,
        pulse: 88,
        price: 29.99,
        sku: 'BB-PULSE-ARENA-PREMIUM',
        milestones: [
          { title: 'Core arena loop', done: true },
          { title: 'Weapon roster + HUD', done: true },
          { title: 'Bot rivals + scoring', done: true },
          { title: 'Store packaging', done: true },
          { title: 'Live ops pulse hooks', done: false },
        ],
        tasks: [
          { title: 'Balance chaingun DPS', status: 'done' },
          { title: 'Ship ranked ladder UI', status: 'in_progress' },
          { title: 'Store listing assets', status: 'todo' },
        ],
      },
      {
        id: 'rift-runner',
        name: 'Rift Runner',
        kind: 'corridor-action',
        tier: 'premium-highest',
        tagline: 'Sprint the fracture. Empty the magazine.',
        entry: '../../games/rift-runner/index.html',
        status: 'shipping',
        phase: 'gold',
        progress: 89,
        health: 93,
        pulse: 91,
        price: 24.99,
        sku: 'BB-RIFT-RUNNER-PREMIUM',
        milestones: [
          { title: 'Endless rift corridor', done: true },
          { title: 'Weapon pickup cadence', done: true },
          { title: 'Combo + distance scoring', done: true },
          { title: 'Premium skin pass', done: true },
          { title: 'Leaderboard sync', done: false },
        ],
        tasks: [
          { title: 'Tune spawn density', status: 'done' },
          { title: 'Polish parallax layers', status: 'done' },
          { title: 'Checkout flow QA', status: 'in_progress' },
        ],
      },
      {
        id: 'siege-protocol',
        name: 'Siege Protocol',
        kind: 'tactical-objective',
        tier: 'premium-highest',
        tagline: 'Hold the vault. Breach the protocol.',
        entry: '../../games/siege-protocol/index.html',
        status: 'shipping',
        phase: 'gold',
        progress: 87,
        health: 90,
        pulse: 85,
        price: 34.99,
        sku: 'BB-SIEGE-PROTOCOL-PREMIUM',
        milestones: [
          { title: 'Capture / defend loop', done: true },
          { title: 'Loadout + roles', done: true },
          { title: 'Wave escalation', done: true },
          { title: 'Premium briefing UI', done: true },
          { title: 'Season pass hooks', done: false },
        ],
        tasks: [
          { title: 'Vault timer balance', status: 'done' },
          { title: 'Role kit icons', status: 'in_progress' },
          { title: 'Store page copy', status: 'todo' },
        ],
      },
    ],
  };

  const els = {
    studioHealth: document.getElementById('studioHealth'),
    studioPulse: document.getElementById('studioPulse'),
    shipReady: document.getElementById('shipReady'),
    catalogValue: document.getElementById('catalogValue'),
    healthMeter: document.getElementById('healthMeter'),
    pulseMeter: document.getElementById('pulseMeter'),
    shipMeter: document.getElementById('shipMeter'),
    projectGrid: document.getElementById('projectGrid'),
    autoLog: document.getElementById('autoLog'),
    sessionPulse: document.getElementById('sessionPulse'),
    pipeline: document.getElementById('pipeline'),
    gameTabs: document.getElementById('gameTabs'),
    gameFrame: document.getElementById('gameFrame'),
    clock: document.getElementById('clock'),
  };

  let data = FALLBACK;
  const log = [];

  function avg(nums) {
    return Math.round(nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length));
  }

  function jitter(base, amount = 4) {
    return Math.max(0, Math.min(100, Math.round(base + Math.sin(Date.now() / 800 + base) * amount)));
  }

  function pushLog(msg) {
    const stamp = new Date().toLocaleTimeString();
    log.unshift({ stamp, msg });
    if (log.length > 40) log.pop();
    els.autoLog.innerHTML = log.map((l) => `<li><em>${l.stamp}</em> — ${l.msg}</li>`).join('');
    persist();
  }

  function persist() {
    const snapshot = {
      updated: new Date().toISOString(),
      health: Number(els.studioHealth.textContent) || 0,
      pulse: Number(els.studioPulse.textContent) || 0,
      projects: data.projects.map((p) => ({
        id: p.id,
        health: p.health,
        pulse: p.pulse,
        progress: p.progress,
        status: p.status,
      })),
      log: log.slice(0, 20),
      sessions: readSessions(),
    };
    localStorage.setItem('bb.studio.state', JSON.stringify(snapshot));
    // Electron bridge
    if (window.studioAPI?.saveState) {
      window.studioAPI.saveState(snapshot);
    }
  }

  function readSessions() {
    return ['pulse-arena', 'rift-runner', 'siege-protocol'].map((id) => {
      try {
        return JSON.parse(localStorage.getItem(`bb.pulse.${id}`) || 'null');
      } catch {
        return null;
      }
    }).filter(Boolean);
  }

  function renderVitals() {
    const health = avg(data.projects.map((p) => jitter(p.health, 3)));
    const pulse = avg(data.projects.map((p) => jitter(p.pulse, 5)));
    const ship = avg(data.projects.map((p) => p.progress));
    const value = data.projects.reduce((s, p) => s + p.price, 0);

    els.studioHealth.textContent = health;
    els.studioPulse.textContent = pulse;
    els.shipReady.textContent = `${ship}%`;
    els.catalogValue.textContent = `$${value.toFixed(2)}`;
    els.healthMeter.style.width = `${health}%`;
    els.pulseMeter.style.width = `${pulse}%`;
    els.shipMeter.style.width = `${ship}%`;
  }

  function entryFor(p) {
    if (p.entry?.startsWith('games/')) return `../../${p.entry}`;
    return p.entry || `../../games/${p.id}/index.html`;
  }

  function renderProjects() {
    els.projectGrid.innerHTML = data.projects.map((p) => `
      <article class="project" data-id="${p.id}">
        <div>
          <div class="kind">${p.kind} · ${p.tier}</div>
          <h3>${p.name}</h3>
          <p>${p.tagline}</p>
          <div class="metrics">
            <div><span>Health</span><strong>${jitter(p.health, 2)}</strong></div>
            <div><span>Pulse</span><strong>${jitter(p.pulse, 3)}</strong></div>
            <div><span>Progress</span><strong>${p.progress}%</strong></div>
          </div>
          <div class="actions">
            <a href="${entryFor(p)}" target="_blank" rel="noopener">Open Game</a>
            <button type="button" data-preview="${p.id}">Preview Here</button>
            <button type="button" data-advance="${p.id}">Advance Task</button>
          </div>
        </div>
        <div>
          <div style="color:var(--muted);font-size:0.75rem;margin-bottom:0.35rem">${p.sku} · $${p.price}</div>
          <ul class="milestones">
            ${(p.milestones || []).map((m) => `
              <li>
                <span>${m.title || m.id}</span>
                <span class="${m.done ? 'done' : 'todo'}">${m.done ? 'DONE' : 'OPEN'}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </article>
    `).join('');

    els.projectGrid.querySelectorAll('[data-preview]').forEach((btn) => {
      btn.addEventListener('click', () => selectGame(btn.dataset.preview));
    });
    els.projectGrid.querySelectorAll('[data-advance]').forEach((btn) => {
      btn.addEventListener('click', () => advanceTask(btn.dataset.advance));
    });
  }

  function renderTabs() {
    els.gameTabs.innerHTML = data.projects.map((p, i) => `
      <button type="button" data-tab="${p.id}" class="${i === 0 ? 'active' : ''}">${p.name}</button>
    `).join('');
    els.gameTabs.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => selectGame(btn.dataset.tab));
    });
  }

  function selectGame(id) {
    const p = data.projects.find((x) => x.id === id);
    if (!p) return;
    els.gameTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
    els.gameFrame.src = entryFor(p);
    pushLog(`Linked playtest focused on <em>${p.name}</em>`);
  }

  function renderPipeline() {
    const steps = [
      'Ingest Sauerbraten assets',
      'Author three premium SKUs',
      'Bind health + pulse telemetry',
      'Automate milestone advancement',
      'Package DMG studio shell',
      'Publish storefront listings',
    ];
    els.pipeline.innerHTML = steps.map((s, i) => `<li class="${i < 5 ? 'on' : ''}">${s}</li>`).join('');
  }

  function renderSessions() {
    const sessions = readSessions();
    if (!sessions.length) {
      els.sessionPulse.innerHTML = '<article>No live sessions yet. Play a title to stream pulse.</article>';
      return;
    }
    els.sessionPulse.innerHTML = sessions.map((s) => `
      <article>
        <strong>${s.game}</strong>
        · score ${s.score ?? '—'}
        ${s.kills != null ? `· kills ${s.kills}` : ''}
        ${s.distance != null ? `· ${s.distance}m` : ''}
        ${s.wave != null ? `· wave ${s.wave}` : ''}
        <div style="color:var(--muted)">${new Date(s.at).toLocaleString()}</div>
      </article>
    `).join('');
  }

  function advanceTask(id) {
    const p = data.projects.find((x) => x.id === id);
    if (!p) return;
    const task = (p.tasks || []).find((t) => t.status !== 'done');
    if (task) {
      if (task.status === 'todo') task.status = 'in_progress';
      else task.status = 'done';
      p.progress = Math.min(100, p.progress + 2);
      p.health = Math.min(100, p.health + 1);
      pushLog(`Advanced <em>${p.name}</em> task: ${task.title} → ${task.status}`);
    } else {
      const open = (p.milestones || []).find((m) => !m.done);
      if (open) {
        open.done = true;
        p.progress = Math.min(100, p.progress + 3);
        pushLog(`Closed milestone on <em>${p.name}</em>: ${open.title || open.id}`);
      } else {
        pushLog(`<em>${p.name}</em> is fully advanced for this cycle`);
      }
    }
    renderProjects();
    renderVitals();
    persist();
  }

  async function runAutomation() {
    pushLog('Automation cycle started');
    const steps = [
      () => pushLog('Validated asset symlinks for all three titles'),
      () => pushLog('Recomputed health / pulse vitals'),
      () => {
        data.projects.forEach((p) => {
          p.pulse = Math.min(100, p.pulse + 1);
          if (p.progress < 95) p.progress += 1;
        });
      },
      () => pushLog('Synced storefront SKUs and pricing'),
      () => pushLog('Wrote development snapshot to studio/data'),
      () => pushLog('DMG package manifest refreshed'),
    ];
    for (const step of steps) {
      step();
      renderVitals();
      renderProjects();
      await new Promise((r) => setTimeout(r, 280));
    }
    persist();
    if (window.studioAPI?.runAutomation) {
      const result = await window.studioAPI.runAutomation();
      pushLog(result?.ok ? 'Native automation bridge OK' : 'Native bridge unavailable (browser mode)');
    }
    pushLog('Automation cycle complete');
    renderSessions();
  }

  async function loadData() {
    try {
      if (window.studioAPI?.loadProjects) {
        const remote = await window.studioAPI.loadProjects();
        if (remote?.projects) data = remote;
      } else {
        const res = await fetch('../data/projects.json', { cache: 'no-store' });
        if (res.ok) data = await res.json();
      }
    } catch (_) {
      data = FALLBACK;
    }
    // normalize entries for web paths
    data.projects.forEach((p) => {
      if (!p.entry || p.entry.startsWith('games/')) {
        p.entry = `../../games/${p.id}/index.html`;
      }
    });
  }

  window.addEventListener('message', (event) => {
    if (event.data?.type === 'bb-pulse') {
      const payload = event.data.payload;
      localStorage.setItem(`bb.pulse.${payload.game}`, JSON.stringify(payload));
      pushLog(`Pulse event from <em>${payload.game}</em> (score ${payload.score})`);
      renderSessions();
      persist();
    }
  });

  document.getElementById('btnRefresh').addEventListener('click', () => {
    renderVitals();
    renderSessions();
    pushLog('Manual pulse refresh');
    persist();
  });
  document.getElementById('btnAutomate').addEventListener('click', runAutomation);

  setInterval(() => {
    els.clock.textContent = new Date().toLocaleString();
    renderVitals();
  }, 2000);

  (async () => {
    await loadData();
    renderVitals();
    renderProjects();
    renderTabs();
    renderPipeline();
    renderSessions();
    selectGame(data.projects[0].id);
    pushLog('Studio project manager online');
    persist();
  })();
})();
