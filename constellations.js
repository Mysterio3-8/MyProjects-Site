(() => {
  'use strict';
  const canvas = document.querySelector('#constellations');
  const paint = canvas?.getContext('2d');
  if (!paint) return;

  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = document.querySelector('#motion-toggle');
  let paused = false;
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
    const count = Math.max(23, Math.min(94, Math.round(width * height / density)));
    // A few clusters and some open space look less like an even wallpaper.
    randomState = 43923;
    points = Array.from({length: count}, (_, i) => {
      const band = i % 9;
      let x = rand(), y = rand();
      if (band < 4) x = 0.06 + x * 0.25;
      else if (band < 7) x = 0.69 + x * 0.29;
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
    const dots = points.map(p => ({
      ...p, x: p.x + Math.sin(t * p.speed + p.phase) * p.slide,
      y: p.y + Math.cos(t * p.speed * .84 + p.phase) * p.slide,
    }));
    for (let i = 0; i < dots.length; i++) {
      const a = dots[i];
      let close = [];
      for (let j = i + 1; j < dots.length; j++) {
        const b = dots[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < reach) close.push({ b, d });
      }
      close = close.sort((l, r) => l.d - r.d).slice(0, 3);
      if (i % 3 !== 2 && close.length >= 2) {
        const b = close[0].b, c = close[1].b;
        if (Math.hypot(b.x - c.x, b.y - c.y) < reach) {
          paint.beginPath();
          paint.moveTo(a.x, a.y); paint.lineTo(b.x, b.y); paint.lineTo(c.x, c.y);
          paint.closePath();
          paint.fillStyle = i % 2 ? 'rgba(147,98,241,.105)' : 'rgba(105,119,231,.095)';
          paint.fill();
        }
      }
      for (const { b, d } of close) {
        paint.lineWidth = .85;
        paint.strokeStyle = `rgba(168,132,255,${.49 * (1 - d / reach) + .075})`;
        paint.beginPath();
        paint.moveTo(a.x, a.y); paint.lineTo(b.x, b.y); paint.stroke();
      }
    }
    for (const p of dots) {
      paint.fillStyle = `rgba(225,219,251,${p.light})`;
      paint.beginPath(); paint.arc(p.x, p.y, p.r, 0, 2 * Math.PI); paint.fill();
    }
  }
  function tick(now) {
    if (prior === 0 || now - prior >= 32) {
      elapsed += prior === 0 ? 0 : Math.min(50, now - prior) / 1000;
      prior = now;
      draw(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = prior = 0;
    if (toggle) {
      toggle.hidden = quiet.matches;
      toggle.textContent = paused ? 'Включить движение фона' : 'Остановить фон';
    }
    if (!paused && !quiet.matches && !document.hidden) frame = requestAnimationFrame(tick);
    else draw(elapsed);
  }
  function fit() { layout(); draw(elapsed); }
  toggle?.addEventListener('click', () => { paused = !paused; syncMotion(); });
  fit();
  syncMotion();
  addEventListener('resize', fit, {passive: true});
  document.addEventListener('visibilitychange', syncMotion);
  quiet.addEventListener?.('change', syncMotion);
})();
