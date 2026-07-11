(() => {
  const { WEAPONS, clamp, dist, rand, loadWeaponImages, createCanvasGame, Input, drawWeaponHud } = BBPremium;

  const canvas = document.getElementById('game');
  const overlay = document.getElementById('overlay');
  const startBtn = document.getElementById('startBtn');
  const els = {
    hp: document.getElementById('hp'),
    score: document.getElementById('score'),
    kills: document.getElementById('kills'),
    streak: document.getElementById('streak'),
    weaponName: document.getElementById('weaponName'),
    ammo: document.getElementById('ammo'),
    timer: document.getElementById('timer'),
  };

  const input = Input();
  let images = {};
  let size = { w: 960, h: 540 };
  let state;

  function reset() {
    state = {
      playing: true,
      time: 180,
      player: { x: 0, y: 0, vx: 0, vy: 0, hp: 100, angle: 0, weapon: 1, ammo: {}, cooldown: 0, invuln: 0 },
      bots: [],
      bullets: [],
      particles: [],
      pickups: [],
      kills: 0,
      streak: 0,
      score: 0,
      shake: 0,
      kick: 0,
      spawnTimer: 0,
    };
    WEAPONS.forEach((w, i) => { state.player.ammo[i] = w.ammo; });
    for (let i = 0; i < 4; i++) spawnBot();
    for (let i = 0; i < 5; i++) spawnPickup();
  }

  function arenaBounds() {
    return { x: 40, y: 40, w: size.w - 80, h: size.h - 80 };
  }

  function spawnBot() {
    const b = arenaBounds();
    state.bots.push({
      x: rand(b.x + 40, b.x + b.w - 40),
      y: rand(b.y + 40, b.y + b.h - 40),
      hp: 70 + rand(0, 40),
      speed: 70 + rand(0, 50),
      angle: rand(0, Math.PI * 2),
      cooldown: rand(0.4, 1.2),
      weapon: Math.floor(rand(1, 6)),
      alive: true,
    });
  }

  function spawnPickup() {
    const b = arenaBounds();
    const kinds = ['ammo', 'health', 'weapon'];
    state.pickups.push({
      x: rand(b.x + 30, b.x + b.w - 30),
      y: rand(b.y + 30, b.y + b.h - 30),
      kind: kinds[Math.floor(rand(0, kinds.length))],
      weapon: Math.floor(rand(1, WEAPONS.length)),
      t: rand(0, Math.PI * 2),
    });
  }

  function fire(from, angle, weaponIdx, friendly) {
    const w = WEAPONS[weaponIdx];
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const spread = pellets > 1 ? rand(-0.18, 0.18) : (weaponIdx === 3 ? rand(-0.04, 0.04) : 0);
      state.bullets.push({
        x: from.x,
        y: from.y,
        vx: Math.cos(angle + spread) * (w.range * 1.6),
        vy: Math.sin(angle + spread) * (w.range * 1.6),
        life: w.range / 500,
        dmg: w.dmg,
        splash: w.splash || 0,
        color: w.color,
        friendly,
      });
    }
    for (let i = 0; i < 6; i++) {
      state.particles.push({
        x: from.x + Math.cos(angle) * 18,
        y: from.y + Math.sin(angle) * 18,
        vx: Math.cos(angle + rand(-0.5, 0.5)) * rand(40, 120),
        vy: Math.sin(angle + rand(-0.5, 0.5)) * rand(40, 120),
        life: rand(0.15, 0.35),
        color: w.color,
      });
    }
  }

  function damageBot(bot, dmg) {
    bot.hp -= dmg;
    if (bot.hp <= 0 && bot.alive) {
      bot.alive = false;
      state.kills += 1;
      state.streak += 1;
      state.score += 100 + state.streak * 25;
      for (let i = 0; i < 18; i++) {
        state.particles.push({
          x: bot.x, y: bot.y,
          vx: rand(-160, 160), vy: rand(-160, 160),
          life: rand(0.3, 0.7), color: '#e76f51',
        });
      }
      setTimeout(() => {
        const idx = state.bots.indexOf(bot);
        if (idx >= 0) state.bots.splice(idx, 1);
        spawnBot();
      }, 400);
    }
  }

  function update(dt) {
    if (!state || !state.playing) return;
    const p = state.player;
    const b = arenaBounds();
    size = { w: canvas.clientWidth, h: canvas.clientHeight };

    state.time -= dt;
    if (state.time <= 0) {
      state.playing = false;
      overlay.classList.remove('hidden');
      overlay.querySelector('h1').textContent = 'MATCH COMPLETE';
      overlay.querySelector('p').textContent = `Score ${state.score} · Kills ${state.kills} · Best streak ${state.streak}`;
      startBtn.textContent = 'REMATCH';
      reportPulse();
      return;
    }

    let mx = 0, my = 0;
    if (input.pressed('KeyW') || input.pressed('ArrowUp')) my -= 1;
    if (input.pressed('KeyS') || input.pressed('ArrowDown')) my += 1;
    if (input.pressed('KeyA') || input.pressed('ArrowLeft')) mx -= 1;
    if (input.pressed('KeyD') || input.pressed('ArrowRight')) mx += 1;
    const len = Math.hypot(mx, my) || 1;
    p.vx = (mx / len) * 220;
    p.vy = (my / len) * 220;
    p.x = clamp(p.x + p.vx * dt, b.x + 16, b.x + b.w - 16);
    p.y = clamp(p.y + p.vy * dt, b.y + 16, b.y + b.h - 16);

    const rect = canvas.getBoundingClientRect();
    const aimX = input.mouse.x - rect.left;
    const aimY = input.mouse.y - rect.top;
    p.angle = Math.atan2(aimY - p.y, aimX - p.x);

    for (let i = 1; i <= 7; i++) {
      if (input.pressed('Digit' + i)) p.weapon = i - 1;
    }

    p.cooldown = Math.max(0, p.cooldown - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    state.kick = Math.max(0, state.kick - dt * 40);
    state.shake = Math.max(0, state.shake - dt * 20);

    const w = WEAPONS[p.weapon];
    if (input.mouse.down && p.cooldown <= 0 && p.ammo[p.weapon] > 0) {
      fire(p, p.angle, p.weapon, true);
      if (Number.isFinite(w.ammo)) p.ammo[p.weapon] -= 1;
      p.cooldown = w.rate / 1000;
      state.kick = 10;
      state.shake = 4;
    }

    state.bots.forEach((bot) => {
      if (!bot.alive) return;
      const ang = Math.atan2(p.y - bot.y, p.x - bot.x);
      bot.angle = ang;
      bot.x += Math.cos(ang) * bot.speed * dt * 0.55;
      bot.y += Math.sin(ang) * bot.speed * dt * 0.55;
      bot.cooldown -= dt;
      if (bot.cooldown <= 0 && dist(bot.x, bot.y, p.x, p.y) < 520) {
        fire(bot, ang + rand(-0.1, 0.1), bot.weapon, false);
        bot.cooldown = WEAPONS[bot.weapon].rate / 1000 + rand(0.2, 0.6);
      }
    });

    state.bullets.forEach((bl) => {
      bl.x += bl.vx * dt;
      bl.y += bl.vy * dt;
      bl.life -= dt;
    });

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const bl = state.bullets[i];
      let hit = false;
      if (bl.friendly) {
        for (const bot of state.bots) {
          if (!bot.alive) continue;
          if (dist(bl.x, bl.y, bot.x, bot.y) < 18) {
            damageBot(bot, bl.dmg);
            if (bl.splash) {
              state.bots.forEach((o) => {
                if (o.alive && dist(bl.x, bl.y, o.x, o.y) < bl.splash) damageBot(o, bl.dmg * 0.45);
              });
            }
            hit = true;
            break;
          }
        }
      } else if (p.invuln <= 0 && dist(bl.x, bl.y, p.x, p.y) < 16) {
        p.hp -= bl.dmg;
        p.invuln = 0.35;
        state.shake = 8;
        state.streak = 0;
        hit = true;
        if (p.hp <= 0) {
          state.playing = false;
          overlay.classList.remove('hidden');
          overlay.querySelector('h1').textContent = 'ELIMINATED';
          overlay.querySelector('p').textContent = `Final score ${state.score}. Re-enter and reclaim the arena.`;
          startBtn.textContent = 'REENTER';
          reportPulse();
        }
      }
      if (hit || bl.life <= 0 || bl.x < 0 || bl.y < 0 || bl.x > size.w || bl.y > size.h) {
        state.bullets.splice(i, 1);
      }
    }

    state.particles.forEach((pt) => {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
    });
    state.particles = state.particles.filter((pt) => pt.life > 0);

    state.pickups.forEach((pk) => {
      pk.t += dt * 3;
      if (dist(pk.x, pk.y, p.x, p.y) < 22) {
        if (pk.kind === 'health') p.hp = clamp(p.hp + 25, 0, 100);
        if (pk.kind === 'ammo') p.ammo[p.weapon] = (p.ammo[p.weapon] || 0) + 12;
        if (pk.kind === 'weapon') {
          p.weapon = pk.weapon;
          p.ammo[pk.weapon] = WEAPONS[pk.weapon].ammo;
        }
        pk.x = rand(b.x + 30, b.x + b.w - 30);
        pk.y = rand(b.y + 30, b.y + b.h - 30);
        state.score += 15;
      }
    });

    els.hp.textContent = Math.max(0, Math.ceil(p.hp));
    els.score.textContent = state.score;
    els.kills.textContent = state.kills;
    els.streak.textContent = state.streak;
    els.weaponName.textContent = WEAPONS[p.weapon].name.toUpperCase();
    els.ammo.textContent = Number.isFinite(p.ammo[p.weapon]) ? p.ammo[p.weapon] : '∞';
    const m = Math.floor(state.time / 60);
    const s = Math.floor(state.time % 60).toString().padStart(2, '0');
    els.timer.textContent = `${m.toString().padStart(2, '0')}:${s}`;
  }

  function draw(ctx) {
    if (!state) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const sx = (Math.random() - 0.5) * state.shake;
    const sy = (Math.random() - 0.5) * state.shake;
    ctx.save();
    ctx.translate(sx, sy);

    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0d1a24');
    g.addColorStop(1, '#081018');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const b = arenaBounds();
    ctx.strokeStyle = 'rgba(46,196,182,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = 'rgba(46,196,182,0.08)';
    for (let x = b.x; x < b.x + b.w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke();
    }
    for (let y = b.y; y < b.y + b.h; y += 48) {
      ctx.beginPath(); ctx.moveTo(b.x, y); ctx.lineTo(b.x + b.w, y); ctx.stroke();
    }

    state.pickups.forEach((pk) => {
      ctx.save();
      ctx.translate(pk.x, pk.y + Math.sin(pk.t) * 3);
      ctx.fillStyle = pk.kind === 'health' ? '#2ec4b6' : pk.kind === 'ammo' ? '#f4a261' : '#8fa3b8';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    state.bots.forEach((bot) => {
      if (!bot.alive) return;
      ctx.save();
      ctx.translate(bot.x, bot.y);
      ctx.rotate(bot.angle);
      if (images.avatar) {
        ctx.drawImage(images.avatar, -18, -18, 36, 36);
      } else {
        ctx.fillStyle = '#e76f51';
        ctx.fillRect(-12, -12, 24, 24);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bot.x - 16, bot.y - 26, 32, 4);
      ctx.fillStyle = '#e76f51';
      ctx.fillRect(bot.x - 16, bot.y - 26, 32 * clamp(bot.hp / 100, 0, 1), 4);
    });

    const p = state.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (images.hands) ctx.drawImage(images.hands, -20, -16, 40, 32);
    else {
      ctx.fillStyle = '#2ec4b6';
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    state.bullets.forEach((bl) => {
      ctx.fillStyle = bl.color;
      ctx.beginPath();
      ctx.arc(bl.x, bl.y, bl.splash ? 5 : 3, 0, Math.PI * 2);
      ctx.fill();
    });

    state.particles.forEach((pt) => {
      ctx.globalAlpha = clamp(pt.life * 2, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 3, 3);
      ctx.globalAlpha = 1;
    });

    drawWeaponHud(ctx, images, WEAPONS[p.weapon], w * 0.72, h - 18, 0.42, state.kick);
    ctx.restore();
  }

  function reportPulse() {
    try {
      const payload = {
        game: 'pulse-arena',
        score: state.score,
        kills: state.kills,
        streak: state.streak,
        at: new Date().toISOString(),
      };
      localStorage.setItem('bb.pulse.pulse-arena', JSON.stringify(payload));
      window.parent?.postMessage({ type: 'bb-pulse', payload }, '*');
    } catch (_) { /* ignore */ }
  }

  const loop = createCanvasGame(canvas, update, draw);

  async function boot() {
    images = await loadWeaponImages('');
    size = loop.resize();
    window.addEventListener('resize', () => { size = loop.resize(); });
    startBtn.addEventListener('click', () => {
      reset();
      state.player.x = size.w / 2;
      state.player.y = size.h / 2;
      overlay.classList.add('hidden');
      loop.start();
    });
  }

  boot();
})();
