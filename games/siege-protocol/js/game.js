(() => {
  const { WEAPONS, clamp, dist, rand, loadWeaponImages, createCanvasGame, Input, drawWeaponHud } = BBPremium;
  const ROLES = {
    assault: { weapon: 3, hp: 110, label: 'Assault' },
    sniper: { weapon: 5, hp: 85, label: 'Sniper' },
    demo: { weapon: 4, hp: 95, label: 'Demo' },
  };

  const canvas = document.getElementById('game');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('startBtn');
  const roleBtns = [...document.querySelectorAll('#roles button')];
  const els = {
    wave: document.getElementById('wave'),
    role: document.getElementById('role'),
    vaultBar: document.getElementById('vaultBar'),
    hp: document.getElementById('hp'),
    weaponName: document.getElementById('weaponName'),
    ammo: document.getElementById('ammo'),
    score: document.getElementById('score'),
  };

  const input = Input();
  let images = {};
  let role = 'assault';
  let state;
  let size = { w: 960, h: 540 };

  roleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      role = btn.dataset.role;
      roleBtns.forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  function reset() {
    const r = ROLES[role];
    state = {
      playing: true,
      role,
      player: {
        x: 0, y: 0, hp: r.hp, maxHp: r.hp,
        weapon: r.weapon, ammo: {}, cooldown: 0, angle: 0, invuln: 0,
      },
      vault: { x: 0, y: 0, r: 70, integrity: 100, contested: false },
      enemies: [],
      bullets: [],
      particles: [],
      wave: 1,
      waveTimer: 18,
      score: 0,
      kick: 0,
      spawnAcc: 0,
    };
    WEAPONS.forEach((w, i) => { state.player.ammo[i] = w.ammo; });
  }

  function spawnEnemy() {
    const side = Math.floor(rand(0, 4));
    let x, y;
    if (side === 0) { x = rand(20, size.w - 20); y = -20; }
    if (side === 1) { x = size.w + 20; y = rand(20, size.h - 20); }
    if (side === 2) { x = rand(20, size.w - 20); y = size.h + 20; }
    if (side === 3) { x = -20; y = rand(20, size.h - 20); }
    state.enemies.push({
      x, y,
      hp: 28 + state.wave * 8,
      speed: 55 + state.wave * 6 + rand(0, 20),
      dmg: 8 + state.wave,
    });
  }

  function fire() {
    const p = state.player;
    const w = WEAPONS[p.weapon];
    if (p.cooldown > 0 || p.ammo[p.weapon] <= 0) return;
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const spread = pellets > 1 ? rand(-0.2, 0.2) : 0;
      state.bullets.push({
        x: p.x, y: p.y,
        vx: Math.cos(p.angle + spread) * (700 + w.range * 0.4),
        vy: Math.sin(p.angle + spread) * (700 + w.range * 0.4),
        life: 0.9,
        dmg: w.dmg,
        splash: w.splash || 0,
        color: w.color,
      });
    }
    if (Number.isFinite(w.ammo)) p.ammo[p.weapon] -= 1;
    p.cooldown = w.rate / 1000;
    state.kick = 10;
  }

  function endGame(won) {
    state.playing = false;
    overlay.classList.remove('hidden');
    overlay.querySelector('h1').textContent = won ? 'PROTOCOL SECURED' : 'VAULT BREACHED';
    overlay.querySelector('p').textContent = `Wave ${state.wave} · Score ${state.score} · Integrity ${Math.ceil(state.vault.integrity)}%`;
    startBtn.textContent = 'REDEPLOY';
    try {
      const payload = {
        game: 'siege-protocol',
        score: state.score,
        wave: state.wave,
        integrity: Math.ceil(state.vault.integrity),
        won,
        at: new Date().toISOString(),
      };
      localStorage.setItem('bb.pulse.siege-protocol', JSON.stringify(payload));
      window.parent?.postMessage({ type: 'bb-pulse', payload }, '*');
    } catch (_) {}
  }

  function update(dt) {
    if (!state?.playing) return;
    size = { w: canvas.clientWidth, h: canvas.clientHeight };
    const p = state.player;
    const v = state.vault;

    let mx = 0, my = 0;
    if (input.pressed('KeyW') || input.pressed('ArrowUp')) my -= 1;
    if (input.pressed('KeyS') || input.pressed('ArrowDown')) my += 1;
    if (input.pressed('KeyA') || input.pressed('ArrowLeft')) mx -= 1;
    if (input.pressed('KeyD') || input.pressed('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, my) || 1;
    p.x = clamp(p.x + (mx / len) * 200 * dt, 20, size.w - 20);
    p.y = clamp(p.y + (my / len) * 200 * dt, 20, size.h - 20);

    const rect = canvas.getBoundingClientRect();
    p.angle = Math.atan2(input.mouse.y - rect.top - p.y, input.mouse.x - rect.left - p.x);
    p.cooldown = Math.max(0, p.cooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    state.kick = Math.max(0, state.kick - dt * 40);

    for (let i = 1; i <= 7; i++) if (input.pressed('Digit' + i)) p.weapon = i - 1;
    if (input.mouse.down) fire();

    state.waveTimer -= dt;
    state.spawnAcc += dt;
    const spawnEvery = clamp(1.4 - state.wave * 0.08, 0.4, 1.4);
    if (state.spawnAcc >= spawnEvery) {
      state.spawnAcc = 0;
      spawnEnemy();
      if (state.wave > 3 && Math.random() > 0.6) spawnEnemy();
    }
    if (state.waveTimer <= 0) {
      state.wave += 1;
      state.waveTimer = 16 + state.wave;
      state.score += 200;
      if (state.wave > 8) endGame(true);
    }

    // vault integrity
    const enemiesOnVault = state.enemies.filter((e) => dist(e.x, e.y, v.x, v.y) < v.r).length;
    const playerOnVault = dist(p.x, p.y, v.x, v.y) < v.r;
    v.contested = enemiesOnVault > 0;
    if (enemiesOnVault > 0) v.integrity -= enemiesOnVault * 4.5 * dt;
    else if (playerOnVault) v.integrity = clamp(v.integrity + 6 * dt, 0, 100);
    if (v.integrity <= 0) endGame(false);

    state.enemies.forEach((e) => {
      const ang = Math.atan2(v.y - e.y, v.x - e.x);
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;
      if (p.invuln <= 0 && dist(e.x, e.y, p.x, p.y) < 20) {
        p.hp -= e.dmg;
        p.invuln = 0.4;
        if (p.hp <= 0) endGame(false);
      }
    });

    state.bullets.forEach((b) => {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    });

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      for (let j = state.bullets.length - 1; j >= 0; j--) {
        const b = state.bullets[j];
        if (dist(b.x, b.y, e.x, e.y) < 16 || (b.splash && dist(b.x, b.y, e.x, e.y) < b.splash * 0.35)) {
          e.hp -= b.dmg;
          if (!b.splash) state.bullets.splice(j, 1);
          if (e.hp <= 0) {
            state.score += 40 + state.wave * 5;
            state.enemies.splice(i, 1);
            for (let k = 0; k < 10; k++) {
              state.particles.push({ x: e.x, y: e.y, vx: rand(-120, 120), vy: rand(-120, 120), life: 0.4, color: '#ff5d4a' });
            }
            break;
          }
        }
      }
    }
    state.bullets = state.bullets.filter((b) => b.life > 0);
    state.particles.forEach((pt) => {
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
    });
    state.particles = state.particles.filter((pt) => pt.life > 0);

    els.wave.textContent = state.wave;
    els.role.textContent = ROLES[state.role].label;
    els.vaultBar.style.width = `${clamp(v.integrity, 0, 100)}%`;
    els.hp.textContent = Math.max(0, Math.ceil(p.hp));
    els.weaponName.textContent = WEAPONS[p.weapon].name.toUpperCase();
    els.ammo.textContent = Number.isFinite(p.ammo[p.weapon]) ? p.ammo[p.weapon] : '∞';
    els.score.textContent = state.score;
  }

  function draw(ctx) {
    if (!state) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const g = ctx.createRadialGradient(state.vault.x, state.vault.y, 20, state.vault.x, state.vault.y, Math.max(w, h));
    g.addColorStop(0, '#143024');
    g.addColorStop(0.45, '#0b1611');
    g.addColorStop(1, '#060a08');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // grid
    ctx.strokeStyle = 'rgba(198,243,74,0.06)';
    for (let x = 0; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    const v = state.vault;
    ctx.beginPath();
    ctx.arc(v.x, v.y, v.r, 0, Math.PI * 2);
    ctx.fillStyle = v.contested ? 'rgba(255,93,74,0.18)' : 'rgba(198,243,74,0.12)';
    ctx.fill();
    ctx.strokeStyle = v.contested ? '#ff5d4a' : '#c6f34a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e7f2ec';
    ctx.font = '700 14px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VAULT', v.x, v.y + 4);

    state.enemies.forEach((e) => {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (images.avatar) ctx.drawImage(images.avatar, -16, -16, 32, 32);
      else { ctx.fillStyle = '#ff5d4a'; ctx.fillRect(-10, -10, 20, 20); }
      ctx.restore();
    });

    const p = state.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (images.hands) ctx.drawImage(images.hands, -22, -18, 44, 36);
    else {
      ctx.fillStyle = '#c6f34a';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    state.bullets.forEach((b) => {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.splash ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });
    state.particles.forEach((pt) => {
      ctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 3, 3);
      ctx.globalAlpha = 1;
    });

    drawWeaponHud(ctx, images, WEAPONS[p.weapon], w * 0.74, h - 14, 0.4, state.kick);
  }

  const loop = createCanvasGame(canvas, update, draw);

  async function boot() {
    images = await loadWeaponImages('');
    size = loop.resize();
    window.addEventListener('resize', () => { size = loop.resize(); });
    startBtn.addEventListener('click', () => {
      reset();
      state.player.x = size.w * 0.5;
      state.player.y = size.h * 0.55;
      state.vault.x = size.w * 0.5;
      state.vault.y = size.h * 0.45;
      overlay.classList.add('hidden');
      loop.start();
    });
  }
  boot();
})();
