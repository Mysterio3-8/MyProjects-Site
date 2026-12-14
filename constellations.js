(() => {
  'use strict';
  const canvas = document.querySelector('#constellations');
  const paint = canvas?.getContext('2d');
  if (!paint) return;

  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, strength: 0, active: false };
  let width, height, reach, points, frame = 0, prior = 0, elapsed = 0;
  let randomState = 43923;
  const rand = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  function layout() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const density = width <= 600 ? 20500 : 18500;
    const count = Math.max(27, Math.min(94, Math.round(width * height / density)));
    // A few clusters and some open space look less like an even wallpaper.
    randomState = 43923;
    points = Array.from({length: count}, (_, i) => {
      const band = i % 9;
      let x = rand(), y = rand();
      if (width >= 700 && band < 4) x = 0.025 + x * 0.30;
      else if (width >= 700 && band < 7) x = 0.66 + x * 0.33;
      if (i < 4) y = .055 + i * .09 + y * .065;
      return { x: x * width, y: y * height, phase: rand() * 6.28, speed: .1 + rand() * .16,
        slide: 8 + 34 * rand(), r: .65 + rand() * 1.45, light: .3 + rand() * .6 };
    });
    reach = Math.min(189, Math.max(100, Math.hypot(width, height) * .145));
    const scale = Math.min(devicePixelRatio || 1, 1.55, Math.sqrt(3200000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    paint.setTransform(scale, 0, 0, scale, 0, 0);
  }
  function draw(t) {
    if (!points) return;
    paint.clearRect(0, 0, width, height);
    const radius = Math.max(175, Math.min(245, reach * 1.33));
    const hot = pointer.strength;
    const px = pointer.x, py = pointer.y;
    if (hot > .003) {
      const aura = paint.createRadialGradient(px, py, 0, px, py, radius);
      aura.addColorStop(0, `rgba(123,115,229,${hot * .19})`);
      aura.addColorStop(.46, `rgba(100,112,215,${hot * .09})`);
      aura.addColorStop(1, 'rgba(95,102,200,0)');
      paint.fillStyle = aura;
      paint.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    }
    const dots = points.map(p => {
      let x = p.x + Math.sin(t * p.speed + p.phase) * p.slide;
      let y = p.y + Math.cos(t * p.speed * .84 + p.phase) * p.slide;
      let highlight = 0;
      if (hot > .003) {
        const dx = x - px, dy = y - py, distance = Math.hypot(dx, dy);
        const falloff = Math.max(0, 1 - distance / radius);
        highlight = falloff * hot;
        // Nearby stars lean toward the pointer, but keep their mesh spacing.
        const pull = .43 * highlight * (1 + p.light * .25);
        x -= dx * pull;
        y -= dy * pull;
      }
      return { x, y, highlight, r: p.r, light: p.light };
    });
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i];
      let close = [];
      for (let j = i + 1; j < dots.length; j++) {
        const b = dots[j];
        const dx = a.x - b.x, dy = a.y - b.y, sq = dx * dx + dy * dy;
        if (sq < reach * reach) close.push({ b, d: Math.sqrt(sq) });
      }
      close = close.sort((l, r) => l.d - r.d).slice(0, 3);
      if (i % 3 !== 2 && close.length >= 2) {
        const b = close[0].b, c = close[1].b;
        if (Math.hypot(b.x - c.x, b.y - c.y) < reach) {
          paint.beginPath();
          paint.moveTo(a.x, a.y); paint.lineTo(b.x, b.y); paint.lineTo(c.x, c.y);
          paint.closePath();
          const tint = i % 2 ? '147,111,250' : '101,136,246';
          paint.fillStyle = `rgba(${tint},${.12 + .22 * (a.highlight + b.highlight + c.highlight) / 3})`;
          paint.fill();
        }
      }
      for (const { b, d } of close) {
        paint.lineWidth = .85;
        paint.strokeStyle = `rgba(168,132,255,${.55 * (1 - d / reach) + .085 + .31 * (a.highlight + b.highlight) / 2})`;
        paint.beginPath();
        paint.moveTo(a.x, a.y); paint.lineTo(b.x, b.y); paint.stroke();
      }
    }
    if (hot > .003) {
      const connected = dots.map(p => ({ p, gap: Math.hypot(p.x - px, p.y - py) }))
        .filter(({gap}) => gap < radius * .9)
        .sort((a,b) => a.gap - b.gap).slice(0, 5);
      paint.lineWidth = 1.15;
      for (const {p, gap} of connected) {
        const strength = (1 - gap / radius) * hot;
        paint.beginPath(); paint.moveTo(px,py); paint.lineTo(p.x,p.y);
        paint.strokeStyle = `rgba(194,168,255,${Math.min(.9, .18 * hot + .86 * strength)})`;
        paint.stroke();
      }
      if (connected.length) {
        paint.beginPath(); paint.arc(px,py,2.4,0,Math.PI*2);
        paint.fillStyle = `rgba(237,224,255,${hot * .94})`;
        paint.fill();
      }
    }
    for (const p of dots) {
      paint.fillStyle = `rgba(225,219,251,${Math.min(1, p.light + p.highlight * .35)})`;
      paint.beginPath(); paint.arc(p.x, p.y, p.r + p.highlight * .75, 0, 2 * Math.PI); paint.fill();
    }
  }
  function tick(now) {
    if (prior === 0 || now - prior >= 32) {
      const dt = prior === 0 ? 0 : Math.min(50, now - prior) / 1000;
      const ease = 1 - Math.exp(-dt * 13);
      elapsed += dt;
      pointer.x += (pointer.tx - pointer.x) * ease;
      pointer.y += (pointer.ty - pointer.y) * ease;
      pointer.strength += (Number(pointer.active) - pointer.strength) * ease;
      if (!pointer.active && pointer.strength < .003) pointer.strength = 0;
      prior = now;
      draw(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = prior = 0;
    if (!quiet.matches && !document.hidden) frame = requestAnimationFrame(tick);
    else {
      pointer.active = false;
      pointer.strength = 0;
      draw(elapsed);
    }
  }
  function fit() { layout(); draw(elapsed); }
  fit();
  syncMotion();
  addEventListener('pointermove', event => {
    if (!fine.matches || !frame || event.pointerType !== 'mouse') return;
    if (!pointer.active && pointer.strength === 0) {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
    pointer.tx = event.clientX;
    pointer.ty = event.clientY;
    pointer.active = true;
  }, {passive: true});
  const release = () => { pointer.active = false; };
  document.documentElement.addEventListener('pointerleave', release, {passive: true});
  addEventListener('blur', release);
  fine.addEventListener?.('change', release);
  addEventListener('resize', fit, {passive: true});
  document.addEventListener('visibilitychange', syncMotion);
  quiet.addEventListener?.('change', syncMotion);
})();
