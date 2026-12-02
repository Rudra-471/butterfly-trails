// Drifting fireflies behind the whole page.
(() => {
  const canvas = document.getElementById("fireflies");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, dpr = 1, flies = [], sprite;

  function makeSprite() {
    const s = document.createElement("canvas");
    s.width = s.height = 64;
    const g = s.getContext("2d");
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, "rgba(255,246,200,1)");
    grd.addColorStop(0.18, "rgba(255,224,130,.9)");
    grd.addColorStop(0.45, "rgba(245,190,80,.25)");
    grd.addColorStop(1, "rgba(245,190,80,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return s;
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(46, Math.max(18, (W * H) / 26000)));
    while (flies.length < n) flies.push(spawn(true));
    flies.length = n;
  }

  function spawn(anywhere) {
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 20,
      a: Math.random() * Math.PI * 2,
      sp: 0.12 + Math.random() * 0.3,
      size: 10 + Math.random() * 18,
      ph: Math.random() * Math.PI * 2,
      blink: 0.6 + Math.random() * 1.4,
    };
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    ctx.clearRect(0, 0, W, H);
    for (const f of flies) {
      f.a += (Math.random() - 0.5) * 0.08;
      f.x += Math.cos(f.a) * f.sp * dt * 0.06;
      f.y += (Math.sin(f.a) * f.sp - 0.08) * dt * 0.06;
      if (f.x < -30) f.x = W + 30;
      if (f.x > W + 30) f.x = -30;
      if (f.y < -30) Object.assign(f, spawn(false));
      if (f.y > H + 30) f.y = -30;
      const glow = 0.25 + 0.75 * Math.pow((Math.sin(now / 1000 * f.blink + f.ph) + 1) / 2, 2);
      ctx.globalAlpha = glow * 0.85;
      const s = f.size * (0.7 + glow * 0.4);
      ctx.drawImage(sprite, f.x - s / 2, f.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    if (!document.hidden && !reduce) requestAnimationFrame(frame);
    else running = false;
  }
  let running = false;
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }

  sprite = makeSprite();
  resize();
  window.addEventListener("resize", resize);
  if (reduce) {
    frame(performance.now());
    return;
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  start();
})();
