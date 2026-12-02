// Small synthesized sound kit (Web Audio) — no audio files needed.
window.Sfx = (() => {
  let ctx = null;
  let master = null;
  let enabled = localStorage.getItem("bt-sound") !== "off";

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone({ freq = 440, to = null, dur = 0.2, type = "sine", gain = 0.3, at = 0, attack = 0.005 }) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  function noise({ dur = 0.05, at = 0, gain = 0.3, freq = 2000, q = 3 }) {
    const c = ensure();
    if (!c || !enabled) return;
    const t = c.currentTime + at;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(bp).connect(g).connect(master);
    src.start(t);
  }

  // pentatonic ladder for footsteps
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];

  return {
    get enabled() { return enabled; },
    setEnabled(on) {
      enabled = on;
      localStorage.setItem("bt-sound", on ? "on" : "off");
      if (on) ensure();
    },
    unlock: ensure,
    click() { tone({ freq: 880, dur: 0.06, type: "triangle", gain: 0.12 }); },
    dice() {
      let at = 0;
      for (let i = 0; i < 11; i++) {
        noise({ dur: 0.035, at, gain: 0.5, freq: 1400 + Math.random() * 2200, q: 4 });
        tone({ freq: 180 + Math.random() * 120, dur: 0.04, type: "square", gain: 0.03, at });
        at += 0.035 + i * 0.011;
      }
    },
    diceLand(value) {
      tone({ freq: 392 + value * 40, dur: 0.18, type: "triangle", gain: 0.2 });
    },
    step(i) {
      const f = SCALE[i % SCALE.length];
      tone({ freq: f, dur: 0.16, type: "sine", gain: 0.22 });
      tone({ freq: f * 2, dur: 0.08, type: "triangle", gain: 0.05 });
    },
    land() {
      tone({ freq: 659.25, dur: 0.25, type: "sine", gain: 0.2 });
      tone({ freq: 987.77, dur: 0.35, type: "sine", gain: 0.16, at: 0.08 });
    },
    turn() {
      tone({ freq: 1318.5, dur: 0.5, type: "sine", gain: 0.08 });
      tone({ freq: 1975.5, dur: 0.6, type: "sine", gain: 0.04, at: 0.03 });
    },
    blocked() {
      tone({ freq: 160, to: 110, dur: 0.25, type: "triangle", gain: 0.3 });
      tone({ freq: 140, to: 95, dur: 0.25, type: "triangle", gain: 0.25, at: 0.16 });
    },
    junction() {
      tone({ freq: 880, to: 140, dur: 0.75, type: "sawtooth", gain: 0.09 });
      tone({ freq: 660, to: 105, dur: 0.75, type: "triangle", gain: 0.2, at: 0.04 });
      noise({ dur: 0.6, at: 0.1, gain: 0.25, freq: 600, q: 0.7 });
    },
    whoosh() {
      noise({ dur: 0.9, gain: 0.35, freq: 900, q: 0.6 });
      tone({ freq: 300, to: 900, dur: 0.9, type: "sine", gain: 0.05 });
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((f, i) => {
        tone({ freq: f, dur: 0.5, type: "triangle", gain: 0.16, at: i * 0.11 });
        tone({ freq: f * 2, dur: 0.3, type: "sine", gain: 0.05, at: i * 0.11 + 0.02 });
      });
      [1046.5, 1318.5, 1567.98, 2093].forEach((f) => tone({ freq: f, dur: 1.4, type: "sine", gain: 0.07, at: 0.75 }));
      for (let i = 0; i < 10; i++) tone({ freq: 2000 + Math.random() * 2500, dur: 0.12, type: "sine", gain: 0.03, at: 0.8 + i * 0.07 });
    },
  };
})();
