(() => {
  'use strict';
  const canvas = document.querySelector('#constellations');
  const paint = canvas?.getContext('2d');
  if (!paint) return;

  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const compact = matchMedia('(max-width: 600px), (pointer: coarse)');
  const pointer = { x: 0, y: 0, anchorX: 0, anchorY: 0, since: 0, active: false, engaged: false, strength: 0 };
  const attached = [];
  let width, height, reach, points, mobile, pixelScale, frame = 0, prior = null;
  let randomState = 43923;
  const rand = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  function layout() {
    const nextWidth = canvas.clientWidth;
    const nextHeight = canvas.clientHeight;
    const nextMobile = compact.matches;
    const nextScale = devicePixelRatio || 1;
    if (!nextWidth || !nextHeight ||
        (nextWidth === width && nextHeight === height && nextMobile === mobile && nextScale === pixelScale)) return;
    width = nextWidth;
    height = nextHeight;
    mobile = nextMobile;
    pixelScale = nextScale;
    const area = width * height;
    const count = mobile
      ? Math.max(22, Math.min(50, Math.round(area / 11300)))
      : Math.max(64, Math.min(88, Math.round(area / 14500)));
    attached.length = 0;
    // A few clusters and some open space look less like an even wallpaper.
    randomState = 43923;
    points = Array.from({length: count}, (_, i) => {
      const band = i % 9;
      let x = rand(), y = rand();
      if (width >= 700 && band < 4) x = 0.025 + x * 0.30;
      else if (width >= 700 && band < 7) x = 0.66 + x * 0.33;
      if (i < 4) y = .055 + i * .09 + y * .065;
      const heading = rand() * Math.PI * 2;
      const speed = (12 + 29 * rand()) * (mobile ? .78 : 1);
      const homeX = Math.cos(heading) * speed, homeY = Math.sin(heading) * speed;
      return { x: x * width, y: y * height, vx: homeX, vy: homeY, homeX, homeY, r: .65 + rand() * 1.45, light: .3 + rand() * .6 };
    });
    reach = mobile
      ? Math.min(108, Math.max(65, Math.min(width, height) * .22))
      : Math.min(189, Math.max(100, Math.hypot(width, height) * .145));
    const scale = Math.min(pixelScale, mobile ? 2 : 1.55, Math.sqrt(3200000 / area));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    paint.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  }
  function movePoints(dt) {
    if (!points || dt === 0) return;
    if (pointer.engaged) {
      // Hold the same nearby dots so the links don't swap at every small move.
      for (let i = attached.length - 1; i >= 0; i--) {
        const p = attached[i];
        if (Math.hypot(p.x - pointer.x, p.y - pointer.y) > 195) attached.splice(i, 1);
      }
      if (attached.length < 2) {
        const candidates = points.filter(p => !attached.includes(p))
          .map(p => ({ p, gap: Math.hypot(p.x - pointer.x, p.y - pointer.y) }))
          .filter(({gap}) => gap < 160).sort((a,b) => a.gap - b.gap);
        attached.push(...candidates.slice(0, 2 - attached.length).map(x => x.p));
      }
    } else if (pointer.strength === 0) attached.length = 0;

    const relax = 1 - Math.exp(-dt * 5.7);
    for (const p of points) {
      const i = attached.indexOf(p);
      let vx = p.homeX, vy = p.homeY;
      if (pointer.engaged && i >= 0) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y, d = Math.hypot(dx, dy);
        const radial = Math.max(-55, Math.min(37, (77 + i * 38 - d) * 1.24));
        const tangential = i === 1 ? -17 : 17;
        if (d > 1) {
          vx = (dx * radial - dy * tangential) / d;
          vy = (dy * radial + dx * tangential) / d;
        }
      }
      p.vx += (vx - p.vx) * relax;
      p.vy += (vy - p.vy) * relax;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x > width) {
        p.x = Math.min(width, Math.max(0, p.x)); p.vx *= -1; p.homeX *= -1;
      }
      if (p.y < 0 || p.y > height) {
        p.y = Math.min(height, Math.max(0, p.y)); p.vy *= -1; p.homeY *= -1;
      }
    }
  }

  function draw() {
    if (!points) return;
    paint.clearRect(0, 0, width, height);
    const radius = Math.max(175, Math.min(245, reach * 1.33));
    const hot = pointer.strength;
    const px = pointer.x, py = pointer.y;
    if (hot > .035) {
      const aura = paint.createRadialGradient(px, py, 0, px, py, radius);
      aura.addColorStop(0, `rgba(153,110,229,${hot * .19})`);
      aura.addColorStop(.46, `rgba(123,91,209,${hot * .09})`);
      aura.addColorStop(1, 'rgba(123,91,209,0)');
      paint.fillStyle = aura;
      paint.fillRect(px - radius, py - radius, radius * 2, radius * 2);
    }
    const dots = points.map(p => ({
      ...p, highlight: hot > .003 ? hot * Math.max(0, 1 - Math.hypot(p.x - px, p.y - py) / radius) : 0,
    }));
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
          const tint = i % 2 ? '156,118,242' : '129,95,218';
          paint.fillStyle = `rgba(${tint},${(mobile ? .08 : .12) + .22 * (a.highlight + b.highlight + c.highlight) / 3})`;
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
    if (hot > .035) {
      paint.lineWidth = 1.05;
      for (const p of attached) {
        const gap = Math.hypot(p.x - px, p.y - py);
        const strength = (1 - gap / radius) * hot;
        paint.beginPath(); paint.moveTo(px,py); paint.lineTo(p.x,p.y);
        paint.strokeStyle = `rgba(194,168,255,${Math.min(.61, .09 * hot + .81 * strength)})`;
        paint.stroke();
      }
      if (attached.length) {
        paint.beginPath(); paint.arc(px,py,1.8,0,Math.PI*2);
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
    const interval = fine.matches && width > 600 ? 15.5 : 31.5;
    if (prior === null || now - prior >= interval) {
      const dt = prior === null ? 1/60 : Math.min(45, now - prior) / 1000;
      pointer.engaged = pointer.active && now - pointer.since >= 170;
      const goal = pointer.engaged ? .74 : 0;
      const easing = 1 - Math.exp(-dt * (pointer.engaged ? 6.5 : 10.5));
      pointer.strength += (goal - pointer.strength) * easing;
      if (!pointer.engaged && pointer.strength < .015) pointer.strength = 0;
      prior = now;
      movePoints(dt);
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function syncMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; prior = null;
    if (!quiet.matches && !document.hidden) frame = requestAnimationFrame(tick);
    else {
      pointer.active = pointer.engaged = false;
      pointer.strength = 0;
      attached.length = 0;
      draw();
    }
  }
  function fit() { layout(); draw(); }
  fit();
  syncMotion();
  addEventListener('pointermove', event => {
    if (!fine.matches || !frame || event.pointerType !== 'mouse') return;
    const x = event.clientX, y = event.clientY;
    if (!pointer.active || Math.hypot(x - pointer.anchorX, y - pointer.anchorY) >= 17) {
      pointer.anchorX = x; pointer.anchorY = y;
      pointer.since = event.timeStamp;
      pointer.engaged = false;
      attached.length = 0;
    }
    pointer.x = x; pointer.y = y;
    pointer.active = true;
  }, {passive: true});
  const release = () => { pointer.active = false; };
  document.documentElement.addEventListener('pointerleave', release, {passive: true});
  addEventListener('blur', release);
  fine.addEventListener?.('change', release);
  addEventListener('resize', fit, {passive: true});
  compact.addEventListener?.('change', fit);
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(canvas);
  document.addEventListener('visibilitychange', syncMotion);
  quiet.addEventListener?.('change', syncMotion);
})();
