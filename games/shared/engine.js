/**
 * BananaBread Premium shared canvas engine helpers.
 * Uses weapon / character textures from /assets.
 */
(function (global) {
  const WEAPONS = [
    { id: 'fist', name: 'Chainsaw', src: 'assets/fist/chainsaw.png', dmg: 28, rate: 180, spread: 90, ammo: Infinity, color: '#c4a35a' },
    { id: 'pistol', name: 'Colt', src: 'assets/pistol/colt.png', dmg: 18, rate: 220, range: 520, ammo: 48, color: '#8fa3b8' },
    { id: 'shotgun', name: 'Shotgun', src: 'assets/shotgun/shotgun.png', dmg: 12, pellets: 6, rate: 700, range: 280, ammo: 24, color: '#b87333' },
    { id: 'chaing', name: 'M134', src: 'assets/chaing/m134.png', dmg: 8, rate: 70, range: 640, ammo: 120, color: '#6b7c8a' },
    { id: 'rocket', name: 'Rocket', src: 'assets/rocket/rl.png', dmg: 55, rate: 900, range: 900, ammo: 8, color: '#d45a3a', splash: 90 },
    { id: 'rifle', name: 'Sniper', src: 'assets/rifle/sniper.png', dmg: 70, rate: 850, range: 1400, ammo: 12, color: '#3d5a4c' },
    { id: 'grenade', name: 'Grenade', src: 'assets/grenade/gl.png', dmg: 48, rate: 1000, range: 420, ammo: 10, color: '#5a7a3d', splash: 110 },
  ];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function now() { return performance.now(); }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function loadWeaponImages(base = '') {
    const out = {};
    await Promise.all(WEAPONS.map(async (w) => {
      try {
        out[w.id] = await loadImage(base + w.src);
      } catch (_) {
        out[w.id] = null;
      }
    }));
    try {
      out.hands = await loadImage(base + 'assets/snout_hands/snout_hands.png');
      out.avatar = await loadImage(base + 'assets/snoutx10k/upper.png');
    } catch (_) { /* optional */ }
    return out;
  }

  function createCanvasGame(canvas, update, draw) {
    const ctx = canvas.getContext('2d');
    let running = false;
    let last = 0;
    let raf = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || canvas.parentElement.clientWidth || 960;
      const h = canvas.clientHeight || canvas.parentElement.clientHeight || 540;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h, dpr };
    }

    function frame(t) {
      if (!running) return;
      const dt = Math.min(0.033, (t - last) / 1000 || 0.016);
      last = t;
      update(dt, t);
      draw(ctx, canvas);
      raf = requestAnimationFrame(frame);
    }

    return {
      ctx,
      resize,
      start() {
        if (running) return;
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      stop() {
        running = false;
        cancelAnimationFrame(raf);
      },
      get running() { return running; },
    };
  }

  function Input() {
    const keys = Object.create(null);
    const mouse = { x: 0, y: 0, down: false };
    window.addEventListener('keydown', (e) => { keys[e.code] = true; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
    window.addEventListener('mousedown', () => { mouse.down = true; });
    window.addEventListener('mouseup', () => { mouse.down = false; });
    return {
      keys,
      mouse,
      pressed(code) { return !!keys[code]; },
    };
  }

  function drawWeaponHud(ctx, images, weapon, x, y, scale = 0.55, kick = 0) {
    const img = images[weapon.id];
    if (!img) {
      ctx.fillStyle = weapon.color;
      ctx.fillRect(x - 40, y - 20 - kick, 80, 40);
      return;
    }
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.save();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(img, x - w / 2, y - h + kick, w, h);
    ctx.restore();
  }

  function pulseMetric(base, variance = 6) {
    return clamp(Math.round(base + Math.sin(Date.now() / 900) * variance + rand(-2, 2)), 0, 100);
  }

  global.BBPremium = {
    WEAPONS,
    clamp,
    lerp,
    dist,
    rand,
    now,
    loadImage,
    loadWeaponImages,
    createCanvasGame,
    Input,
    drawWeaponHud,
    pulseMetric,
  };
})(typeof window !== 'undefined' ? window : globalThis);
