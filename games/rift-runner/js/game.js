(() => {
  const { WEAPONS, clamp, rand, loadWeaponImages, createCanvasGame, Input, drawWeaponHud } = BBPremium;
  const canvas = document.getElementById('game');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('startBtn');
  const els = {
    combo: document.getElementById('combo'),
    distance: document.getElementById('distance'),
    hp: document.getElementById('hp'),
    weaponName: document.getElementById('weaponName'),
    ammo: document.getElementById('ammo'),
    score: document.getElementById('score'),
  };

  const input = Input();
  let images = {};
  let state;
  let size = { w: 960, h: 540 };

  function reset() {
    state = {
      playing: true,
      lane: 1,
      targetLane: 1,
      laneY: [0, 0, 0],
      speed: 280,
      distance: 0,
      hp: 100,
      weapon: 2,
      ammo: {},
      cooldown: 0,
      combo: 0,
      score: 0,
      kick: 0,
      enemies: [],
      shots: [],
      pickups: [],
      particles: [],
      walls: [],
      spawn: 0,
      t: 0,
    };
    WEAPONS.forEach((w, i) => { state.ammo[i] = w.ammo; });
    for (let i = 0; i < 18; i++) {
      state.walls.push({ z: i * 90, offset: rand(-20, 20) });
    }
  }

  function laneToY(lane) {
    const mid = size.h * 0.55;
    return mid + (lane - 1) * 78;
  }

  function spawnEnemy() {
    state.enemies.push({
      lane: Math.floor(rand(0, 3)),
      z: size.w + rand(40, 220),
      hp: 24 + state.distance / 40,
      kind: Math.random() > 0.7 ? 'heavy' : 'scout',
    });
  }

  function spawnPickup() {
    state.pickups.push({
      lane: Math.floor(rand(0, 3)),
      z: size.w + rand(80, 300),
      kind: Math.random() > 0.5 ? 'ammo' : 'weapon',
      weapon: Math.floor(rand(1, WEAPONS.length)),
    });
  }

  function fire() {
    const w = WEAPONS[state.weapon];
    if (state.cooldown > 0 || state.ammo[state.weapon] <= 0) return;
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      state.shots.push({
        x: 140,
        y: laneToY(state.lane) + rand(-8, 8),
        vx: 900 + w.range * 0.2,
        dmg: w.dmg,
        color: w.color,
        splash: w.splash || 0,
      });
    }
    if (Number.isFinite(w.ammo)) state.ammo[state.weapon] -= 1;
    state.cooldown = w.rate / 1000;
    state.kick = 12;
  }

  function update(dt) {
    if (!state?.playing) return;
    size = { w: canvas.clientWidth, h: canvas.clientHeight };
    state.t += dt;
    state.speed = 280 + Math.min(220, state.distance / 12);
    state.distance += state.speed * dt * 0.08;
    state.score += Math.floor(state.speed * dt * 0.2) + state.combo;
    state.cooldown = Math.max(0, state.cooldown - dt);
    state.kick = Math.max(0, state.kick - dt * 40);

    // Lane changes are edge-triggered in the keydown handler below.
    state.lane += (state.targetLane - state.lane) * Math.min(1, dt * 12);

    for (let i = 1; i <= 7; i++) if (input.pressed('Digit' + i)) state.weapon = i - 1;
    if (input.pressed('Space') || input.mouse.down) fire();

    state.spawn -= dt;
    if (state.spawn <= 0) {
      spawnEnemy();
      if (Math.random() > 0.55) spawnPickup();
      state.spawn = clamp(1.1 - state.distance / 800, 0.35, 1.1);
    }

    const scroll = state.speed * dt;
    state.walls.forEach((wall) => {
      wall.z -= scroll;
      if (wall.z < -100) {
        wall.z += 18 * 90;
        wall.offset = rand(-24, 24);
      }
    });

    state.enemies.forEach((e) => { e.z -= scroll; });
    state.pickups.forEach((p) => { p.z -= scroll; });

    state.shots.forEach((s) => { s.x += s.vx * dt; });

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      for (let j = state.shots.length - 1; j >= 0; j--) {
        const s = state.shots[j];
        if (Math.abs(s.y - laneToY(e.lane)) < 28 && Math.abs(s.x - e.z) < 30) {
          e.hp -= s.dmg;
          state.shots.splice(j, 1);
          state.particles.push({ x: e.z, y: laneToY(e.lane), life: 0.35, color: s.color });
          if (e.hp <= 0) {
            state.combo += 1;
            state.score += 50 + state.combo * 10;
            state.enemies.splice(i, 1);
            break;
          }
        }
      }
      if (e.z < 120 && Math.abs(state.lane - e.lane) < 0.45) {
        state.hp -= e.kind === 'heavy' ? 18 : 10;
        state.combo = 0;
        state.enemies.splice(i, 1);
        if (state.hp <= 0) endRun();
      } else if (e.z < -40) {
        state.enemies.splice(i, 1);
        state.combo = 0;
      }
    }

    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const p = state.pickups[i];
      if (p.z < 130 && Math.abs(state.lane - p.lane) < 0.4) {
        if (p.kind === 'ammo') state.ammo[state.weapon] = (state.ammo[state.weapon] || 0) + 10;
        else {
          state.weapon = p.weapon;
          state.ammo[p.weapon] = WEAPONS[p.weapon].ammo;
        }
        state.pickups.splice(i, 1);
      } else if (p.z < -40) state.pickups.splice(i, 1);
    }

    state.shots = state.shots.filter((s) => s.x < size.w + 40);
    state.particles.forEach((p) => { p.life -= dt; p.x += 40 * dt; });
    state.particles = state.particles.filter((p) => p.life > 0);

    els.combo.textContent = state.combo;
    els.distance.textContent = `${Math.floor(state.distance)}m`;
    els.hp.textContent = Math.max(0, Math.ceil(state.hp));
    els.weaponName.textContent = WEAPONS[state.weapon].name.toUpperCase();
    els.ammo.textContent = Number.isFinite(state.ammo[state.weapon]) ? state.ammo[state.weapon] : '∞';
    els.score.textContent = state.score;
  }

  function endRun() {
    state.playing = false;
    overlay.classList.remove('hidden');
    overlay.querySelector('h1').textContent = 'RIFT COLLAPSED';
    overlay.querySelector('p').textContent = `Distance ${Math.floor(state.distance)}m · Score ${state.score} · Combo peak logged to studio pulse.`;
    startBtn.textContent = 'RUN AGAIN';
    try {
      const payload = { game: 'rift-runner', score: state.score, distance: Math.floor(state.distance), at: new Date().toISOString() };
      localStorage.setItem('bb.pulse.rift-runner', JSON.stringify(payload));
      window.parent?.postMessage({ type: 'bb-pulse', payload }, '*');
    } catch (_) {}
  }

  function draw(ctx) {
    if (!state) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1a1024');
    g.addColorStop(0.55, '#100a14');
    g.addColorStop(1, '#07050a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // perspective corridor
    state.walls.sort((a, b) => b.z - a.z).forEach((wall) => {
      const depth = clamp(wall.z / (w * 1.2), 0.05, 1);
      const scale = 1.4 - depth;
      const cx = w * 0.5 + wall.offset * (1 - depth);
      const top = h * 0.18 + depth * 20;
      const bot = h * 0.88 - depth * 30;
      ctx.strokeStyle = `rgba(255,107,74,${0.08 + (1 - depth) * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 220 * scale, top);
      ctx.lineTo(cx - 90 * scale, bot);
      ctx.moveTo(cx + 220 * scale, top);
      ctx.lineTo(cx + 90 * scale, bot);
      ctx.stroke();
      ctx.fillStyle = `rgba(79,209,197,${0.03 + (1 - depth) * 0.05})`;
      ctx.fillRect(cx - 40 * scale, bot - 4, 80 * scale, 3);
    });

    // lanes
    for (let i = 0; i < 3; i++) {
      const y = laneToY(i);
      ctx.strokeStyle = i === Math.round(state.lane) ? 'rgba(79,209,197,0.45)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(80, y);
      ctx.lineTo(w - 40, y);
      ctx.stroke();
    }

    state.pickups.forEach((p) => {
      ctx.fillStyle = p.kind === 'ammo' ? '#f4a261' : '#4fd1c5';
      ctx.beginPath();
      ctx.arc(p.z, laneToY(p.lane), 9, 0, Math.PI * 2);
      ctx.fill();
    });

    state.enemies.forEach((e) => {
      const y = laneToY(e.lane);
      ctx.save();
      ctx.translate(e.z, y);
      if (images.avatar) ctx.drawImage(images.avatar, -22, -22, 44, 44);
      else {
        ctx.fillStyle = e.kind === 'heavy' ? '#ff6b4a' : '#c45a8a';
        ctx.fillRect(-16, -16, 32, 32);
      }
      ctx.restore();
    });

    state.shots.forEach((s) => {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y - 2, 14, 4);
    });

    state.particles.forEach((p) => {
      ctx.globalAlpha = clamp(p.life * 3, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 4, 4);
      ctx.globalAlpha = 1;
    });

    // player
    const py = laneToY(state.lane);
    ctx.save();
    ctx.translate(110, py);
    if (images.hands) ctx.drawImage(images.hands, -28, -24, 56, 48);
    else {
      ctx.fillStyle = '#4fd1c5';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawWeaponHud(ctx, images, WEAPONS[state.weapon], w * 0.78, h - 12, 0.4, state.kick);

    // speed lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 10; i++) {
      const y = (i * 73 + state.t * 120) % h;
      ctx.beginPath();
      ctx.moveTo(w * 0.3, y);
      ctx.lineTo(w, y + 8);
      ctx.stroke();
    }
  }

  // Fix lane switching: use keydown edge detection
  let laneLock = false;
  window.addEventListener('keydown', (e) => {
    if (!state?.playing || laneLock) return;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      state.targetLane = Math.max(0, Math.round(state.lane) - 1);
      laneLock = true;
    }
    if (e.code === 'KeyD' || e.code === 'ArrowRight') {
      state.targetLane = Math.min(2, Math.round(state.lane) + 1);
      laneLock = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)) laneLock = false;
  });

  const loop = createCanvasGame(canvas, update, draw);

  async function boot() {
    images = await loadWeaponImages('');
    size = loop.resize();
    window.addEventListener('resize', () => { size = loop.resize(); });
    startBtn.addEventListener('click', () => {
      reset();
      overlay.classList.add('hidden');
      loop.start();
    });
  }
  boot();
})();
