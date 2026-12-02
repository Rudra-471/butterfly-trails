(() => {
  "use strict";

  const D = window.BOARD_DATA;
  const NS = "http://www.w3.org/2000/svg";
  const JUNCTION = 24;
  const FINISH = 48;
  const ORDER = ["pink", "blue", "green", "orange"];
  const C = {
    pink:   { label: "Pink",   main: "#ef5d93", tint: "#fde3ee", dark: "#7d1d47", light: "#ffb3cf" },
    blue:   { label: "Blue",   main: "#3f9be6", tint: "#daeffc", dark: "#14487a", light: "#a8d6ff" },
    green:  { label: "Green",  main: "#4fb862", tint: "#dcf5da", dark: "#1d5a2b", light: "#b0efb9" },
    orange: { label: "Orange", main: "#f28f2f", tint: "#fde5c6", dark: "#7a3f0c", light: "#ffd09a" },
  };
  // where waiting pawns hover around the START sign (left-wing colours on the left)
  const START_SLOT = { pink: [-99, -60], orange: [-33, -66], green: [33, -66], blue: [99, -60] };
  const HUB_NUDGE = { pink: [-16, -10], orange: [-16, 10], blue: [16, -10], green: [16, 10] };

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const $ = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? Math.min(ms, 150) : ms));
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ------------------------------------------------------------------ shapes */
  function polarPath(fn, steps = 96) {
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2 - Math.PI / 2;
      const r = fn(a);
      d += (i ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + " " + (Math.sin(a) * r).toFixed(2);
    }
    return d + "Z";
  }
  function shapeFor(colour, R = 20) {
    const s = R / 19;
    const p = (x, y) => `${(x * s).toFixed(2)} ${(y * s).toFixed(2)}`;
    switch (colour) {
      case "pink":
        return polarPath((a) => R * (0.9 + 0.16 * Math.abs(Math.cos(4 * a))));
      case "orange": {
        let d = "";
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
          const r = i % 2 ? R * 0.9 : R * 1.1;
          d += (i ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + " " + (Math.sin(a) * r).toFixed(2);
        }
        return d + "Z";
      }
      case "blue":
        return `M${p(0, -26)} C${p(6, -16)} ${p(19, -8)} ${p(19, 3)} A${19 * s} ${19 * s} 0 0 1 ${p(-19, 3)} C${p(-19, -8)} ${p(-6, -16)} ${p(0, -26)} Z`;
      case "green":
        return `M${p(-18, 17)} C${p(-23, -6)} ${p(-6, -20)} ${p(20, -18)} C${p(22, 6)} ${p(6, 21)} ${p(-18, 17)} Z`;
    }
  }
  const TEXT_DY = { pink: 0, orange: 0, blue: 3, green: 0 };
  const SPARKLE = "M0 -7 L1.6 -1.6 L7 0 L1.6 1.6 L0 7 L-1.6 1.6 L-7 0 L-1.6 -1.6Z";

  /* butterfly (used for pawns, avatars, banner, setup) */
  const UPPER = "M-2 -4 C-8 -20 -28 -29 -31 -14 C-32 -4 -18 1 -2 0 Z";
  const LOWER = "M-2 2 C-15 3 -26 12 -19 21 C-13 28 -4 17 -2 5 Z";
  function wingMarkup(upperFill, lowerFill, cls) {
    return `<g class="wing ${cls}">
      <path d="${UPPER}" fill="${upperFill}" stroke="#fffaf0" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="${LOWER}" fill="${lowerFill}" stroke="#fffaf0" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M-5 -3 C-12 -12 -20 -17 -26 -15" stroke="#fffaf0" stroke-width="1" fill="none" opacity=".55"/>
      <circle cx="-17" cy="-12" r="3.6" fill="#fffaf0" opacity=".8"/>
      <circle cx="-12" cy="13" r="2.3" fill="#fffaf0" opacity=".65"/>
    </g>`;
  }
  function bodyMarkup() {
    return `<path d="M-1.5 -13 Q-5 -21 -10 -24 M1.5 -13 Q5 -21 10 -24" stroke="#3a2410" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <circle cx="-10" cy="-24" r="2" fill="#e8c27a"/><circle cx="10" cy="-24" r="2" fill="#e8c27a"/>
      <ellipse rx="3.4" ry="12" cy="3" fill="#3a2410" stroke="#e8c27a" stroke-width="1.1"/>
      <circle cy="-10.5" r="3.8" fill="#3a2410" stroke="#e8c27a" stroke-width="1.1"/>`;
  }
  function butterflyInner(colour, prefix = "wg") {
    const f = `url(#${prefix}-${colour})`;
    return wingMarkup(f, f, "l") + `<g transform="scale(-1 1)">${wingMarkup(f, f, "r")}</g>` + bodyMarkup();
  }
  function butterflySvg(colour, extraClass = "") {
    return `<span class="bfly ${extraClass}"><svg viewBox="-35 -29 70 58" aria-hidden="true">${butterflyInner(colour, "hwg")}</svg></span>`;
  }
  function heroButterflySvg() {
    const g = (k) => `url(#hwg-${k})`;
    return `<span class="bfly"><svg viewBox="-35 -29 70 58" aria-hidden="true">
      ${wingMarkup(g("pink"), g("green"), "l")}
      <g transform="scale(-1 1)">${wingMarkup(g("blue"), g("orange"), "r")}</g>
      ${bodyMarkup()}</svg></span>`;
  }
  function addWingGradients(defs, prefix) {
    for (const k of ORDER) {
      const g = el("radialGradient", { id: `${prefix}-${k}`, cx: "1", cy: "0.45", r: "1.15" }, defs);
      el("stop", { offset: "0%", "stop-color": "#fffaf0" }, g);
      el("stop", { offset: "25%", "stop-color": C[k].light }, g);
      el("stop", { offset: "70%", "stop-color": C[k].main }, g);
      el("stop", { offset: "100%", "stop-color": C[k].dark }, g);
    }
  }
  addWingGradients($("defsSprite"), "hwg");

  /* ------------------------------------------------------------------ board */
  const svg = $("board");
  const [VW, VH] = D.viewBox;
  svg.setAttribute("viewBox", `0 0 ${VW} ${VH}`);
  const spaceEls = {};
  const trailEls = {};
  const pawnEls = {};
  let hubJunction, hubFinish, hubStart, pawnLayer, fxLayer;

  function smoothPath(pts) {
    let d = `M${pts[0][0]} ${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0]} ${p2[1]}`;
    }
    return d;
  }

  function buildBoard() {
    const defs = el("defs", {}, svg);
    addWingGradients(defs, "wg");
    const bg = el("radialGradient", { id: "boardGlow" }, defs);
    el("stop", { offset: "0%", "stop-color": "#f5d48a", "stop-opacity": ".32" }, bg);
    el("stop", { offset: "60%", "stop-color": "#f5d48a", "stop-opacity": ".08" }, bg);
    el("stop", { offset: "100%", "stop-color": "#f5d48a", "stop-opacity": "0" }, bg);
    const lg = el("radialGradient", { id: "lanternGlow" }, defs);
    el("stop", { offset: "0%", "stop-color": "#fff0b8", "stop-opacity": ".95" }, lg);
    el("stop", { offset: "40%", "stop-color": "#f5c35b", "stop-opacity": ".45" }, lg);
    el("stop", { offset: "100%", "stop-color": "#f5c35b", "stop-opacity": "0" }, lg);
    const lw = el("linearGradient", { id: "lanternWindow", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: "0%", "stop-color": "#5a3a12" }, lw);
    el("stop", { offset: "100%", "stop-color": "#2a1a08" }, lw);
    const fl = el("linearGradient", { id: "flame", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el("stop", { offset: "0%", "stop-color": "#fffbe0" }, fl);
    el("stop", { offset: "55%", "stop-color": "#ffd66b" }, fl);
    el("stop", { offset: "100%", "stop-color": "#f08a1c" }, fl);
    const sh = el("filter", { id: "softShadow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
    el("feDropShadow", { dx: 0, dy: 4, stdDeviation: 4, "flood-color": "#000", "flood-opacity": ".45" }, sh);
    const glow = el("filter", { id: "litGlow", x: "-60%", y: "-60%", width: "220%", height: "220%" }, defs);
    el("feDropShadow", { dx: 0, dy: 0, stdDeviation: 6, "flood-color": "#fff3c4", "flood-opacity": ".95" }, glow);

    el("ellipse", { cx: VW / 2, cy: VH / 2, rx: VW * 0.58, ry: VH * 0.56, fill: "url(#boardGlow)", class: "board-glow" }, svg);
    el("image", { href: "assets/butterfly-board.webp", x: 0, y: 0, width: VW, height: VH }, svg);

    // one group per colour: ribbon + moving lights + spaces
    for (const k of ORDER) {
      const g = el("g", { class: "trail", "data-colour": k }, svg);
      trailEls[k] = g;
      const s = D.tracks[k].spaces;
      for (const part of [s.slice(0, 25), s.slice(24)]) {
        const d = smoothPath(part);
        el("path", { d, class: "ribbon-under" }, g);
        el("path", { d, class: "ribbon", stroke: C[k].main }, g);
        el("path", { d, class: "ribbon-lights" }, g);
      }
      spaceEls[k] = [];
      const shape = shapeFor(k, 20);
      s.forEach(([x, y], i) => {
        if (i === 0 || i === JUNCTION || i === FINISH) return;
        const sp = el("g", { class: "space", transform: `translate(${x} ${y})` }, g);
        const t = el("title", {}, sp);
        t.textContent = `${C[k].label} · space ${i}`;
        const wrap = el("g", { class: "shape-wrap" }, sp);
        el("path", { d: shape, class: "shape", fill: C[k].tint, stroke: C[k].dark }, wrap);
        const tx = el("text", { y: TEXT_DY[k], fill: C[k].dark }, wrap);
        tx.textContent = i;
        spaceEls[k][i] = sp;
      });
    }

    // START
    const [sx, sy] = D.start;
    hubStart = el("g", { class: "hub hub-start", transform: `translate(${sx} ${sy})`, filter: "url(#softShadow)" }, svg);
    el("rect", { x: -62, y: -22, width: 124, height: 44, rx: 13, fill: "#0b1d22", stroke: "#e8c27a", "stroke-width": 3, class: "hub-core" }, hubStart);
    el("rect", { x: -56, y: -16, width: 112, height: 32, rx: 9, fill: "none", stroke: "#e8c27a", "stroke-width": 1, opacity: 0.4 }, hubStart);
    const st = el("text", { fill: "#fbf3e2", "font-size": 20, "letter-spacing": 3, x: 1.5 }, hubStart);
    st.textContent = "START";

    // JUNCTION
    const [jx, jy] = D.junction;
    hubJunction = el("g", { class: "hub hub-junction", transform: `translate(${jx} ${jy})` }, svg);
    el("circle", { r: 64, fill: "none", stroke: "#e8c27a", "stroke-width": 2, "stroke-dasharray": "3 9", "stroke-linecap": "round", opacity: 0.7, class: "jring" }, hubJunction);
    const oct = (r) => polarPath((a) => r / Math.cos(((a + Math.PI / 2 + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8), 256);
    const jcore = el("g", { filter: "url(#softShadow)" }, hubJunction);
    el("path", { d: oct(52), class: "hub-core", fill: "#0b1d22", stroke: "#e8c27a", "stroke-width": 4 }, jcore);
    el("path", { d: oct(44), fill: "none", stroke: "#e8c27a", "stroke-width": 1.5, opacity: 0.55 }, jcore);
    const jt = el("text", { y: -7, fill: "#fbf3e2", "font-size": 38 }, jcore);
    jt.textContent = "24";
    const jl = el("text", { y: 23, fill: "#e8c27a", "font-size": 11, "letter-spacing": 1.5 }, jcore);
    jl.textContent = "JUNCTION";

    // FINISH lantern
    const [fx, fy] = D.finish;
    hubFinish = el("g", { class: "hub hub-finish", transform: `translate(${fx} ${fy})` }, svg);
    el("circle", { r: 95, fill: "url(#lanternGlow)", class: "lantern-glow" }, hubFinish);
    const lan = el("g", { filter: "url(#softShadow)", transform: "translate(0 -6)" }, hubFinish);
    el("circle", { cy: -50, r: 7, fill: "none", stroke: "#e8c27a", "stroke-width": 3.5 }, lan);
    el("path", { d: "M-26 -32 L26 -32 L16 -44 L-16 -44Z", fill: "#e8c27a" }, lan);
    el("rect", { x: -29, y: -33, width: 58, height: 62, rx: 11, fill: "#0b1d22", stroke: "#e8c27a", "stroke-width": 3.5 }, lan);
    el("rect", { x: -20, y: -25, width: 40, height: 46, rx: 8, fill: "url(#lanternWindow)" }, lan);
    el("path", { d: "M0 -21 C9 -9 11 0 0 14 C-11 0 -9 -9 0 -21Z", fill: "url(#flame)", class: "lantern-flame" }, lan);
    el("path", { d: "M-20 -2 H20 M0 -25 V21", stroke: "#e8c27a", "stroke-width": 1.5, opacity: 0.55 }, lan);
    el("rect", { x: -25, y: 29, width: 50, height: 9, rx: 3, fill: "#e8c27a" }, lan);
    const fin = el("g", { transform: "translate(0 62)", filter: "url(#softShadow)" }, hubFinish);
    el("rect", { x: -64, y: -17, width: 128, height: 34, rx: 10, fill: "#0b1d22", stroke: "#e8c27a", "stroke-width": 2.5 }, fin);
    const flt = el("text", { fill: "#fbf3e2", "font-size": 15, "letter-spacing": 2.5, x: 1 }, fin);
    flt.innerHTML = `<tspan fill="#e8c27a">48</tspan> · FINISH`;

    pawnLayer = el("g", { class: "pawns" }, svg);
    fxLayer = el("g", { class: "fx", "pointer-events": "none" }, svg);
  }

  function makePawn(colour) {
    const c = C[colour];
    const g = el("g", { class: "pawn" }, pawnLayer);
    el("ellipse", { cx: 0, cy: 14, rx: 26, ry: 9, fill: c.main, opacity: 0.55, stroke: c.light, "stroke-width": 2, class: "base" }, g);
    const shadow = el("ellipse", { cx: 0, cy: 14, rx: 17, ry: 5.5, fill: "#000", opacity: 0.45 }, g);
    const lift = el("g", {}, g);
    const inner = el("g", { class: "lift-inner" }, lift);
    el("circle", { cx: 0, cy: -12, r: 36, class: "halo", stroke: c.light }, inner);
    el("circle", { cx: 0, cy: -12, r: 29, fill: "#0b1d22", "fill-opacity": 0.78, stroke: c.main, "stroke-width": 3.5, filter: "url(#softShadow)" }, inner);
    el("circle", { cx: 0, cy: -12, r: 24.5, fill: "none", stroke: "#e8c27a", "stroke-width": 1, opacity: 0.6 }, inner);
    const b = el("g", { transform: "translate(0 -11) scale(.86)" }, inner);
    b.innerHTML = butterflyInner(colour, "wg");
    g._lift = lift;
    g._shadow = shadow;
    return g;
  }

  function pawnXY(colour, pos) {
    if (pos === 0) {
      const [dx, dy] = START_SLOT[colour];
      return [D.start[0] + dx, D.start[1] + dy];
    }
    if (pos === JUNCTION || pos === FINISH) {
      const [hx, hy] = pos === JUNCTION ? D.junction : D.finish;
      const [dx, dy] = HUB_NUDGE[colour];
      return [hx + dx, hy + dy - (pos === FINISH ? 8 : 0)];
    }
    return D.tracks[colour].spaces[pos];
  }

  function placePawn(colour, x, y, lift = 0, scale = 1, rot = 0) {
    const g = pawnEls[colour];
    g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    g._lift.setAttribute("transform", `translate(0 ${(-lift).toFixed(1)}) rotate(${rot.toFixed(1)} 0 -10) scale(${scale.toFixed(3)})`);
    const sh = Math.max(0.45, 1 - lift / 70);
    g._shadow.setAttribute("rx", (17 * sh).toFixed(1));
    g._shadow.setAttribute("opacity", (0.45 * sh).toFixed(2));
    g._xy = [x, y];
  }

  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function animate(dur, fn) {
    if (reduceMotion) dur = Math.min(dur, 90);
    return new Promise((res) => {
      const t0 = performance.now();
      const frame = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        fn(t);
        if (t < 1) requestAnimationFrame(frame);
        else res();
      };
      requestAnimationFrame(frame);
    });
  }

  function hop(colour, toPos, dur = 280) {
    const [x0, y0] = pawnEls[colour]._xy;
    const [x1, y1] = pawnXY(colour, toPos);
    const dir = x1 < x0 ? -1 : 1;
    return animate(dur, (t) => {
      const e = ease(t);
      const arc = Math.sin(Math.PI * t);
      placePawn(colour, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, arc * 30, 1 + arc * 0.1, arc * 8 * dir);
    });
  }

  function glide(colour, positions, dur, onFrame) {
    const pts = [pawnEls[colour]._xy, ...positions.map((p) => (p === JUNCTION ? D.junction : pawnXY(colour, p)))];
    const lens = [0];
    for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = lens[lens.length - 1] || 1;
    let frameN = 0;
    return animate(dur, (t) => {
      const d = ease(t) * total;
      let i = 1;
      while (i < lens.length - 1 && lens[i] < d) i++;
      const seg = (d - lens[i - 1]) / (lens[i] - lens[i - 1] || 1);
      const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * seg;
      const y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * seg;
      const lift = Math.sin(t * Math.PI) * 46 + Math.sin(t * Math.PI * 10) * 5;
      placePawn(colour, x, y, lift, 1 + Math.sin(t * Math.PI) * 0.2, Math.sin(t * Math.PI * 6) * 18);
      if (onFrame && frameN++ % 3 === 0) onFrame(x, y - lift - 10);
    });
  }

  /* ------------------------------------------------------------------ effects */
  function sparkles(x, y, colour, n = 8, spread = 60, size = 1) {
    if (reduceMotion) return;
    const cols = [C[colour].light, "#fff6d0", C[colour].main, "#e8c27a"];
    for (let i = 0; i < n; i++) {
      const g = el("g", { transform: `translate(${x} ${y})` }, fxLayer);
      const p = el("path", { d: SPARKLE, fill: cols[i % cols.length] }, g);
      const a = rnd(0, Math.PI * 2);
      const r = rnd(spread * 0.4, spread);
      const s = rnd(0.6, 1.4) * size;
      const anim = p.animate(
        [
          { transform: `translate(0px, 0px) scale(${s}) rotate(0deg)`, opacity: 1 },
          { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r - 12}px) scale(0) rotate(${rnd(90, 240)}deg)`, opacity: 0 },
        ],
        { duration: rnd(500, 900), easing: "cubic-bezier(.2,.7,.3,1)" }
      );
      anim.onfinish = () => g.remove();
    }
  }
  function ring(x, y, colour, maxScale = 5, width = 5) {
    if (reduceMotion) return;
    const g = el("g", { transform: `translate(${x} ${y})` }, fxLayer);
    const c = el("circle", { r: 20, fill: "none", stroke: colour, "stroke-width": width }, g);
    const anim = c.animate(
      [{ transform: "scale(.6)", opacity: 1 }, { transform: `scale(${maxScale})`, opacity: 0 }],
      { duration: 800, easing: "cubic-bezier(.1,.7,.3,1)" }
    );
    anim.onfinish = () => g.remove();
  }
  function shakeBoard() {
    const f = $("boardFrame");
    f.classList.remove("shake");
    void f.offsetWidth;
    f.classList.add("shake");
  }

  /* ------------------------------------------------------------------ die */
  const cube = $("cube");
  const rollBtn = $("rollBtn");
  const FACE_ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  let rot = [0, 0];
  const TILT = [-13, 16];
  function setCube(r) {
    cube.style.transform = `rotateX(${r[0] + TILT[0]}deg) rotateY(${r[1] + TILT[1]}deg)`;
  }
  function nextAngle(cur, base, turns) {
    return base + 360 * Math.ceil((cur + turns * 360 - base) / 360);
  }
  function spinDie(v) {
    const [ax, ay] = FACE_ROT[v];
    rot = [nextAngle(rot[0], ax, 2), nextAngle(rot[1], ay, 2 + (Math.random() < 0.5 ? 1 : 0))];
    rollBtn.classList.remove("rolling");
    void rollBtn.offsetWidth;
    rollBtn.classList.add("rolling");
    setCube(rot);
    return wait(1000);
  }
  function showRollResult(v) {
    const r = $("rollResult");
    r.textContent = v;
    r.classList.remove("show");
    void r.offsetWidth;
    r.classList.add("show");
  }
  setCube(rot);

  /* ------------------------------------------------------------------ UI helpers */
  const root = document.documentElement;
  function setAccent(colour) {
    root.style.setProperty("--accent", C[colour].main);
    root.style.setProperty("--accent-tint", C[colour].tint);
    root.style.setProperty("--accent-dark", C[colour].dark);
    root.style.setProperty("--accent-light", C[colour].light);
  }

  let toastTimer = 0;
  function toast(html, ms = 1800) {
    const t = $("toast");
    t.innerHTML = html;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms);
  }

  function banner(p) {
    const b = $("turnBanner");
    $("tbName").textContent = `${p.name}'s turn`;
    $("tbSmall").textContent = p.cpu ? "Computer" : "Your move";
    $("tbBfly").innerHTML = butterflySvg(p.colour, "fast");
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const nameHtml = (p) => `<b style="color:${C[p.colour].light}">${esc(p.name)}</b>`;

  function log(p, html) {
    const li = document.createElement("li");
    li.innerHTML = (p ? `<span class="dot" style="background:${C[p.colour].main};color:${C[p.colour].main}"></span>` : "") + html;
    const list = $("log");
    list.prepend(li);
    while (list.children.length > 40) list.lastChild.remove();
  }

  /* ------------------------------------------------------------------ game state */
  let G = null;
  let gameSeq = 0;
  let lastTurnColour = null;
  const cur = () => G.players[G.current];
  const alive = (id) => G && G.id === id;

  function save() {
    if (!G) return;
    if (G.phase === "over") return localStorage.removeItem("bt-game");
    localStorage.setItem("bt-game", JSON.stringify({ players: G.players, current: G.current, exact: G.exact }));
  }

  const CROWN = `<svg class="crown" viewBox="0 0 24 24" aria-label="Leading"><path fill="currentColor" d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z"/></svg>`;

  function renderPlayers() {
    const list = $("playerList");
    list.innerHTML = "";
    G.players.forEach((p, i) => {
      const li = document.createElement("li");
      li.className = "player";
      li.style.setProperty("--c", C[p.colour].main);
      li.style.setProperty("--t", C[p.colour].tint);
      li.title = `${p.name} — hover to see the ${C[p.colour].label.toLowerCase()} trail`;
      li.innerHTML = `
        <span class="player-icon">${butterflySvg(p.colour)}</span>
        <span class="player-name"><span>${esc(p.name)}</span>${p.cpu ? "<small>CPU</small>" : ""}${CROWN}</span>
        <span class="player-pos"></span>
        <span class="player-sub"></span>
        <span class="progress"><b></b><i></i><em></em></span>`;
      const focusOn = () => { svg.classList.add("has-focus"); trailEls[p.colour].classList.add("focus"); };
      const focusOff = () => { svg.classList.remove("has-focus"); trailEls[p.colour].classList.remove("focus"); };
      li.addEventListener("mouseenter", focusOn);
      li.addEventListener("mouseleave", focusOff);
      li.addEventListener("touchstart", () => { focusOn(); setTimeout(focusOff, 1400); }, { passive: true });
      list.appendChild(li);
    });
    updatePlayers();
  }

  function updatePlayers(bumpColour) {
    const items = $("playerList").children;
    const top = Math.max(...G.players.map((p) => p.pos));
    const leaders = G.players.filter((p) => p.pos === top);
    G.players.forEach((p, i) => {
      const li = items[i];
      if (!li) return;
      li.classList.toggle("active", i === G.current && G.phase !== "over");
      li.classList.toggle("leader", top > 0 && leaders.length === 1 && leaders[0] === p);
      const pos = li.querySelector(".player-pos");
      pos.innerHTML = p.pos === 0 ? `0<span>/48</span>` : `${p.pos}<span>/48</span>`;
      if (bumpColour === p.colour) {
        pos.classList.remove("bump");
        void pos.offsetWidth;
        pos.classList.add("bump");
      }
      let sub;
      if (p.pos === 0) sub = "Waiting at Start";
      else if (p.pos === FINISH) sub = "Lit the lantern!";
      else if (p.pos < JUNCTION) sub = `${JUNCTION - p.pos} to the Junction · careful!`;
      else sub = `Past the Junction · ${FINISH - p.pos} to go`;
      li.querySelector(".player-sub").textContent = sub;
      li.querySelector(".progress b").style.width = `${(p.pos / FINISH) * 100}%`;
    });
  }

  function updateTurnUI(hint) {
    if (!G) return;
    const p = cur();
    setAccent(p.colour);
    const over = G.phase === "over";
    if (lastTurnColour !== p.colour) {
      lastTurnColour = p.colour;
      $("turnAvatar").innerHTML = butterflySvg(p.colour);
      const card = $("turnCard");
      card.classList.remove("swap");
      void card.offsetWidth;
      card.classList.add("swap");
    }
    $("turnKicker").textContent = over ? "Winner" : p.cpu ? "Computer playing" : "Now playing";
    $("turnLabel").textContent = over ? `${G.winner.name} wins!` : `${p.name}'s turn`;
    let h = hint;
    if (!h) {
      if (over) h = "The lantern is lit";
      else if (G.phase === "await") h = p.cpu ? "Thinking…" : finePointer ? "Click the die to roll" : "Tap the die to roll";
      else if (G.phase === "rolling") h = "Rolling…";
      else h = "";
    }
    $("turnHint").textContent = h;
    const canRoll = G.phase === "await" && !p.cpu;
    rollBtn.disabled = !canRoll;
    rollBtn.classList.toggle("ready", canRoll);
    rollBtn.setAttribute("aria-label", canRoll ? `Roll the die for ${p.name}` : "Die");
    for (const k in pawnEls) pawnEls[k].classList.toggle("active", !over && k === p.colour);
    if (!over && pawnEls[p.colour] && G.phase === "await") pawnLayer.appendChild(pawnEls[p.colour]);
    svg.classList.toggle("has-turn", !over);
    for (const k of ORDER) trailEls[k].classList.toggle("active", !over && k === p.colour);
    updatePlayers();
  }

  function clearSpaceMarks() {
    document.querySelectorAll(".space.target, .space.lit").forEach((n) => n.classList.remove("target", "lit"));
  }

  function startGame(players, exact) {
    G = {
      id: ++gameSeq,
      players: players.map((p) => ({ colour: p.colour, name: p.name, cpu: !!p.cpu, pos: p.pos || 0 })),
      current: 0,
      exact,
      phase: "await",
      winner: null,
    };
    pawnLayer.innerHTML = "";
    fxLayer.innerHTML = "";
    for (const k in pawnEls) delete pawnEls[k];
    hubFinish.classList.remove("lit");
    clearSpaceMarks();
    for (const k of ORDER) {
      trailEls[k].classList.toggle("unused", !G.players.some((p) => p.colour === k));
    }
    for (const p of G.players) {
      pawnEls[p.colour] = makePawn(p.colour);
      placePawn(p.colour, ...pawnXY(p.colour, p.pos));
    }
    lastTurnColour = null;
    $("log").innerHTML = "";
    $("confetti").innerHTML = "";
    renderPlayers();
    return G;
  }

  function beginTurn() {
    const id = G.id;
    G.phase = "await";
    updateTurnUI();
    save();
    Sfx.turn();
    banner(cur());
    if (cur().cpu) {
      setTimeout(() => { if (alive(id) && G.phase === "await") roll(); }, 1100);
    }
  }

  function endTurn(id) {
    if (!alive(id) || G.phase === "over") return;
    G.current = (G.current + 1) % G.players.length;
    beginTurn();
  }

  async function roll() {
    if (!G || G.phase !== "await") return;
    const id = G.id;
    const p = cur();
    G.phase = "rolling";
    updateTurnUI();
    Sfx.dice();
    const v = 1 + Math.floor(Math.random() * 6);
    await spinDie(v);
    if (!alive(id)) return;
    Sfx.diceLand(v);
    showRollResult(v);
    await move(p, v, id);
  }

  async function move(p, v, id) {
    const from = p.pos;
    let target = from + v;
    G.phase = "moving";
    const pawn = pawnEls[p.colour];

    if (target > FINISH) {
      if (G.exact) {
        const need = FINISH - from;
        updateTurnUI(`Rolled ${v} — needs exactly ${need}`);
        toast(`${nameHtml(p)} needs exactly <b style="color:#e8c27a">${need}</b> to reach the lantern`, 1600);
        log(p, `${nameHtml(p)} rolled ${v} — needs exactly ${need}, stays on ${from}`);
        Sfx.blocked();
        pawn.classList.remove("shake");
        void pawn.getBBox();
        pawn.classList.add("shake");
        await wait(1300);
        pawn.classList.remove("shake");
        return endTurn(id);
      }
      target = FINISH;
    }

    updateTurnUI(`Rolled a ${v} — flying to ${target === FINISH ? "the lantern" : target}`);

    // light up the route ahead
    const route = [];
    for (let i = from + 1; i <= target; i++) if (spaceEls[p.colour][i]) route.push(spaceEls[p.colour][i]);
    for (const s of route) {
      s.classList.add("lit");
      await wait(55);
    }
    const targetEl = spaceEls[p.colour][target];
    if (targetEl) { targetEl.classList.remove("lit"); targetEl.classList.add("target"); }
    if (!alive(id)) return;

    pawnLayer.appendChild(pawn);
    pawn.classList.add("flying");
    for (let i = from + 1; i <= target; i++) {
      await hop(p.colour, i);
      if (!alive(id)) return;
      p.pos = i;
      const se = spaceEls[p.colour][i];
      if (se) se.classList.remove("lit");
      const [x, y] = pawnXY(p.colour, i);
      sparkles(x, y + 6, p.colour, 4, 34, 0.7);
      Sfx.step(i - from - 1);
      updatePlayers(p.colour);
      await wait(30);
    }
    pawn.classList.remove("flying");
    clearSpaceMarks();

    const [lx, ly] = pawnXY(p.colour, target);

    if (target === JUNCTION) {
      Sfx.junction();
      hubJunction.classList.remove("hit");
      void hubJunction.getBBox();
      hubJunction.classList.add("hit");
      ring(D.junction[0], D.junction[1], "#ff6a8f", 6, 6);
      ring(D.junction[0], D.junction[1], "#e8c27a", 4, 3);
      sparkles(D.junction[0], D.junction[1], p.colour, 16, 110, 1.3);
      shakeBoard();
      toast(`${nameHtml(p)} stopped on the <b style="color:#e8c27a">Junction</b><br>Back to START!`, 2100);
      log(p, `${nameHtml(p)} rolled ${v} and stopped on <b>24</b> — sent back to Start`);
      updateTurnUI("Junction! Flying back to Start…");
      await wait(900);
      if (!alive(id)) return;
      Sfx.whoosh();
      const back = [];
      for (let i = JUNCTION - 1; i >= 0; i--) back.push(i);
      pawn.classList.add("flying");
      await glide(p.colour, back, 1500, (x, y) => sparkles(x, y, p.colour, 1, 26, 0.8));
      pawn.classList.remove("flying");
      if (!alive(id)) return;
      p.pos = 0;
      placePawn(p.colour, ...pawnXY(p.colour, 0));
      const [sx2, sy2] = pawnXY(p.colour, 0);
      ring(sx2, sy2, C[p.colour].light, 3, 4);
      updatePlayers(p.colour);
      await wait(400);
      return endTurn(id);
    }

    if (target === FINISH) return win(p, v);

    Sfx.land();
    ring(lx, ly, C[p.colour].light, 2.6, 4);
    sparkles(lx, ly, p.colour, 10, 60);
    log(p, `${nameHtml(p)} rolled ${v} → ${target}`);
    await wait(380);
    endTurn(id);
  }

  function win(p, v) {
    G.phase = "over";
    G.winner = p;
    hubFinish.classList.add("lit");
    log(p, `${nameHtml(p)} rolled ${v} and reached the lantern!`);
    updateTurnUI();
    save();
    Sfx.win();
    const [fx, fy] = D.finish;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        ring(fx, fy - 10, i % 2 ? "#e8c27a" : C[p.colour].light, 7, 5);
        sparkles(fx, fy - 10, p.colour, 18, 150, 1.5);
      }, i * 380);
    }
    confetti();
    const id = G.id;
    setTimeout(() => {
      if (!alive(id)) return;
      $("winBadge").innerHTML = butterflySvg(p.colour);
      $("winTitle").textContent = `${p.name} wins!`;
      $("winSub").textContent = `${C[p.colour].label} reached the lantern on 48.`;
      const st = $("standings");
      st.innerHTML = "";
      [...G.players].sort((a, b) => b.pos - a.pos).forEach((q, i) => {
        const li = document.createElement("li");
        li.innerHTML = `<span class="rank">${i + 1}</span><span class="mini">${butterflySvg(q.colour)}</span><span>${esc(q.name)}</span><span class="pos">${q.pos === 0 ? "Start" : q.pos + " / 48"}</span>`;
        st.appendChild(li);
      });
      openDialog("winDialog");
    }, 1700);
  }

  function confetti() {
    const box = $("confetti");
    box.innerHTML = "";
    if (reduceMotion) return;
    const cols = ORDER.map((k) => C[k].main).concat(["#e8c27a"]);
    for (let i = 0; i < 44; i++) {
      const f = document.createElement("span");
      f.className = "fly";
      f.style.left = `${Math.random() * 100}%`;
      f.style.setProperty("--fc", cols[i % cols.length]);
      f.style.setProperty("--dur", `${3.6 + Math.random() * 3}s`);
      f.style.setProperty("--dx", `${(Math.random() - 0.5) * 300}px`);
      f.style.setProperty("--rot", `${(Math.random() - 0.5) * 80}deg`);
      f.style.animationDelay = `${Math.random() * 1.6}s`;
      f.style.scale = String(0.6 + Math.random() * 0.9);
      box.appendChild(f);
    }
    setTimeout(() => { box.innerHTML = ""; }, 9500);
  }

  /* ------------------------------------------------------------------ dialogs */
  function openDialog(id) {
    const d = $(id);
    if (!d.open) d.showModal();
  }
  function closeDialog(id) {
    const d = $(id);
    if (d.open) d.close();
  }
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  /* setup */
  const prefs = JSON.parse(localStorage.getItem("bt-setup") || "null") || {
    mode: 4,
    picked: ["pink", "blue"],
    names: {},
    cpu: {},
    exact: true,
  };
  const setupBox = $("playerSetup");
  const ICON_HUMAN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4"/><path d="M4 21c.8-4.5 4-7 8-7s7.2 2.5 8 7z"/></svg>`;
  const ICON_CPU = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2 4v6h6V9H9zM9 1h2v3H9zm4 0h2v3h-2zM9 20h2v3H9zm4 0h2v3h-2zM1 9h3v2H1zm0 4h3v2H1zm19-4h3v2h-3zm0 4h3v2h-3z"/></svg>`;
  $("heroBfly").innerHTML = heroButterflySvg();

  function renderSetup(popColour) {
    const seg = document.querySelector(".seg");
    seg.dataset.mode = prefs.mode;
    document.querySelectorAll(".seg-btn").forEach((b) => b.setAttribute("aria-checked", String(+b.dataset.mode === prefs.mode)));
    $("exactToggle").checked = prefs.exact;
    setupBox.innerHTML = "";
    for (const k of ORDER) {
      const on = prefs.mode === 4 || prefs.picked.includes(k);
      const card = document.createElement("div");
      card.className = `pcard ${on ? "on" : "off"}${popColour === k ? " pop" : ""}`;
      card.style.setProperty("--c", C[k].main);
      card.style.setProperty("--t", C[k].tint);
      card.innerHTML = `
        <button type="button" class="pcard-head" ${prefs.mode === 4 ? "disabled" : ""} aria-pressed="${on}">
          ${butterflySvg(k)}<span>${C[k].label}</span><span class="check"></span>
        </button>
        <input type="text" maxlength="14" aria-label="${C[k].label} player name" placeholder="${C[k].label}" ${on ? "" : "disabled"}>
        <div class="who" role="group" aria-label="${C[k].label} controlled by">
          <button type="button" data-cpu="0" aria-pressed="${!prefs.cpu[k]}" ${on ? "" : "disabled"}>${ICON_HUMAN}Human</button>
          <button type="button" data-cpu="1" aria-pressed="${!!prefs.cpu[k]}" ${on ? "" : "disabled"}>${ICON_CPU}Computer</button>
        </div>`;
      const input = card.querySelector("input");
      input.value = prefs.names[k] || "";
      input.addEventListener("input", () => { prefs.names[k] = input.value; });
      card.querySelector(".pcard-head").addEventListener("click", () => {
        Sfx.click();
        if (prefs.picked.includes(k)) {
          if (prefs.picked.length > 1) prefs.picked = prefs.picked.filter((x) => x !== k);
        } else {
          prefs.picked = [...prefs.picked, k].slice(-2);
        }
        renderSetup(k);
      });
      card.querySelectorAll(".who button").forEach((b) => b.addEventListener("click", () => {
        Sfx.click();
        prefs.cpu[k] = b.dataset.cpu === "1";
        renderSetup();
      }));
      setupBox.appendChild(card);
    }
    const ready = prefs.mode === 4 || prefs.picked.length === 2;
    $("startBtn").disabled = !ready;
    $("pickHint").textContent = prefs.mode === 2 ? (ready ? "Two colours picked. Tap a colour to swap." : "Pick one more colour") : "All four colours take flight";
  }

  document.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
    Sfx.click();
    prefs.mode = +b.dataset.mode;
    renderSetup();
  }));
  $("exactToggle").addEventListener("change", (e) => { prefs.exact = e.target.checked; Sfx.click(); });

  function openSetup() {
    const saved = JSON.parse(localStorage.getItem("bt-game") || "null");
    $("resumeBtn").hidden = !(saved && !G);
    renderSetup();
    openDialog("setupDialog");
  }

  $("setupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    Sfx.unlock();
    const colours = prefs.mode === 4 ? ORDER : ORDER.filter((k) => prefs.picked.includes(k));
    if (colours.length !== prefs.mode) return;
    localStorage.setItem("bt-setup", JSON.stringify(prefs));
    const players = colours.map((k) => ({
      colour: k,
      name: (prefs.names[k] || "").trim() || C[k].label,
      cpu: !!prefs.cpu[k],
    }));
    closeDialog("setupDialog");
    closeDialog("winDialog");
    startGame(players, prefs.exact);
    log(null, `New ${colours.length}-player game. ${esc(players[0].name)} starts.`);
    beginTurn();
  });

  $("resumeBtn").addEventListener("click", () => {
    const saved = JSON.parse(localStorage.getItem("bt-game") || "null");
    if (!saved) return;
    Sfx.unlock();
    closeDialog("setupDialog");
    startGame(saved.players, saved.exact);
    G.current = saved.current % G.players.length;
    log(null, "Game resumed.");
    beginTurn();
  });

  $("setupDialog").addEventListener("cancel", (e) => { if (!G) e.preventDefault(); });

  /* restart / new game */
  let confirmAction = null;
  function confirmBox(title, text, okLabel, action) {
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = text;
    $("confirmOk").textContent = okLabel;
    confirmAction = action;
    openDialog("confirmDialog");
  }
  $("confirmOk").addEventListener("click", () => {
    closeDialog("confirmDialog");
    if (confirmAction) confirmAction();
  });

  function restart() {
    if (!G) return openSetup();
    const players = G.players.map((p) => ({ colour: p.colour, name: p.name, cpu: p.cpu }));
    const exact = G.exact;
    closeDialog("winDialog");
    startGame(players, exact);
    log(null, `Restarted. ${esc(players[0].name)} starts.`);
    beginTurn();
  }

  $("restartBtn").addEventListener("click", () => {
    Sfx.click();
    if (!G || G.phase === "over") return restart();
    confirmBox("Restart this game?", "All butterflies fly back to Start. Same players.", "Restart", restart);
  });
  $("newGameBtn").addEventListener("click", () => {
    Sfx.click();
    if (!G || G.phase === "over") return openSetup();
    confirmBox("Start a new game?", "This ends the current game so you can pick players again.", "New game", () => {
      G.id = -1;
      G = null;
      localStorage.removeItem("bt-game");
      openSetup();
    });
  });
  $("playAgainBtn").addEventListener("click", restart);
  $("winSetupBtn").addEventListener("click", () => { closeDialog("winDialog"); G = null; openSetup(); });
  $("rulesBtn").addEventListener("click", () => { Sfx.click(); openDialog("rulesDialog"); });

  const soundBtn = $("soundBtn");
  function syncSound() {
    soundBtn.setAttribute("aria-pressed", String(Sfx.enabled));
    soundBtn.title = Sfx.enabled ? "Sound on" : "Sound off";
  }
  soundBtn.addEventListener("click", () => { Sfx.setEnabled(!Sfx.enabled); syncSound(); Sfx.click(); });
  syncSound();

  /* rolling */
  rollBtn.addEventListener("click", () => { Sfx.unlock(); if (G && !cur().cpu) roll(); });
  document.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    if (document.querySelector("dialog[open]")) return;
    if (e.target.closest && e.target.closest("button, input, a")) return;
    e.preventDefault();
    Sfx.unlock();
    if (G && !cur().cpu) roll();
  });

  /* ------------------------------------------------------------------ boot */
  buildBoard();
  setAccent("pink");
  $("turnAvatar").innerHTML = butterflySvg("pink");
  openSetup();

  window.__bt = { get state() { return G; }, roll, D };
})();
