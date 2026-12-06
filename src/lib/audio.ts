// Web Audio engine: synthesized instruments, a generated hall reverb, and foley.
// Everything is scheduled on the AudioContext clock, which is also the booth's master clock.
import { type Song, chord, hz, midi, spb } from "./songs";

let ctx: AudioContext | null = null;
let master: GainNode, bus: GainNode, verb: ConvolverNode, noise: AudioBuffer;
let muted = (() => {
  try {
    return localStorage.getItem("npp:muted") === "1";
  } catch {
    return false;
  }
})();

export const isMuted = () => muted;

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem("npp:muted", m ? "1" : "0");
  } catch {}
  if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
}

/** Call from a user gesture. Safe to call repeatedly. */
export function unlock() {
  if (!ctx) {
    try {
      ctx = new AudioContext({ latencyHint: "interactive" });
    } catch {
      return null;
    }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 3;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(comp).connect(ctx.destination);
    verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 2.8);
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    verb.connect(wet).connect(master);
    bus = ctx.createGain();
    bus.connect(master);
    bus.connect(verb);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    ambience(ctx);
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  return ctx;
}

/** Master clock in seconds. Falls back to performance time if audio is unavailable. */
export const now = () => (ctx ? ctx.currentTime : performance.now() / 1000);
/** How far behind the clock the speakers are; visuals subtract this to stay in sync with what is heard. */
export const latency = () => (ctx ? (ctx as any).outputLatency || ctx.baseLatency || 0 : 0);

/** Room tone for the night post office: a low hearth rumble and the odd crackle of the fire. */
function ambience(c: AudioContext) {
  const len = c.sampleRate * 4;
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) d[i] = last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // brown noise
  const src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf;
  src.loop = true;
  lp.type = "lowpass";
  lp.frequency.value = 320;
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(0.22, c.currentTime + 4);
  src.connect(lp).connect(g).connect(master);
  src.start();
  setInterval(() => {
    if (muted || c.state !== "running" || Math.random() > 0.3) return;
    const t = c.currentTime + Math.random() * 0.2;
    burst(master, t, 0.008 + Math.random() * 0.02, 0.015 + Math.random() * 0.05, "highpass", 1500 + Math.random() * 3000);
  }, 170);
}

let previewing: Playback | null = null;
/** A few bars of the tier's carol when a stamp is chosen. */
export function preview(song: Song) {
  previewing?.stop(0.35);
  previewing = play(song, song.shutters[0] + 2);
}
export function stopPreview() {
  previewing?.stop(0.4);
  previewing = null;
}

function impulse(c: AudioContext, seconds: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4; // gentle low-pass so the tail is warm, not hissy
      d[i] = lp * Math.pow(1 - i / len, 3.2);
    }
  }
  return buf;
}

// ── Instruments ──────────────────────────────────────────────────────────────

function env(g: AudioParam, t: number, peak: number, attack: number, decay: number) {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(peak, t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function fm(out: AudioNode, f: number, t: number, o: { ratio: number; index: number; decay: number; gain: number }) {
  const c = ctx!;
  const car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain();
  car.frequency.value = f;
  mod.frequency.value = f * o.ratio;
  mg.gain.setValueAtTime(f * o.index, t);
  mg.gain.exponentialRampToValueAtTime(f * 0.01, t + o.decay * 0.5);
  env(g.gain, t, o.gain, 0.003, o.decay);
  mod.connect(mg).connect(car.frequency);
  car.connect(g).connect(out);
  car.start(t);
  mod.start(t);
  car.stop(t + o.decay + 0.1);
  mod.stop(t + o.decay + 0.1);
}

function piano(out: AudioNode, f: number, t: number, gain: number, decay = 2.4) {
  const c = ctx!;
  const lp = c.createBiquadFilter(), g = c.createGain();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(5200, f * 7), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, f * 1.4), t + decay * 0.6);
  env(g.gain, t, gain, 0.006, decay);
  lp.connect(g).connect(out);
  [
    [1, 0.7, "triangle"],
    [2.003, 0.22, "sine"],
    [3.01, 0.08, "sine"],
  ].forEach(([r, a, type]) => {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type as OscillatorType;
    o.frequency.value = f * (r as number);
    og.gain.value = a as number;
    o.connect(og).connect(lp);
    o.start(t);
    o.stop(t + decay + 0.1);
  });
}

function bass(out: AudioNode, f: number, t: number, dur: number, gain: number, pluck: boolean) {
  const c = ctx!;
  const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
  o.type = pluck ? "triangle" : "sine";
  o.frequency.value = f;
  lp.type = "lowpass";
  lp.frequency.value = 600;
  if (pluck) env(g.gain, t, gain, 0.008, Math.min(dur, 0.7));
  else {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.1);
  }
  o.connect(lp).connect(g).connect(out);
  o.start(t);
  o.stop(t + dur * 1.2 + 0.1);
}

function burst(out: AudioNode, t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, q = 1) {
  const c = ctx!;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noise;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  env(g.gain, t, gain, 0.002, dur);
  s.connect(f).connect(g).connect(out);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

function sleigh(out: AudioNode, t: number, gain: number) {
  for (let i = 0; i < 3; i++) burst(out, t + i * 0.012 + Math.random() * 0.006, 0.09, gain, "bandpass", 7200 + i * 900, 6);
}

function voice(out: AudioNode, kind: Song["voice"], f: number, t: number, gain: number) {
  if (kind === "musicbox") {
    fm(out, f, t, { ratio: 3.5, index: 1.4, decay: 2.2, gain });
    fm(out, f * 2, t, { ratio: 1, index: 0.2, decay: 0.6, gain: gain * 0.25 }); // tine sparkle
  } else if (kind === "celesta") {
    fm(out, f, t, { ratio: 4, index: 0.9, decay: 1.5, gain });
    fm(out, f, t, { ratio: 1, index: 0.3, decay: 1.2, gain: gain * 0.5 });
  } else piano(out, f, t, gain);
}

// ── Songs ────────────────────────────────────────────────────────────────────

export interface Playback {
  start: number;
  beat: number;
  at(beat: number): number;
  stop(fade?: number): void;
}

/** Schedule a whole carol. `until` cuts it short (single retakes) with a soft fade. */
export function play(song: Song, until = song.end): Playback {
  const c = unlock();
  const beat = spb(song);
  const start = now() + 0.25;
  const at = (b: number) => start + b * beat;
  if (!c) return { start, beat, at, stop() {} };
  const out = c.createGain();
  out.gain.value = 1;
  out.connect(bus);

  for (const [b, d, n] of song.melody) {
    if (b >= until) break;
    voice(out, song.voice, hz(midi(n)), at(b), 0.32 * (b % song.beatsPerBar === 0 ? 1 : 0.82));
    if (song.voice === "musicbox" && d >= 2) voice(out, song.voice, hz(midi(n) - 12), at(b), 0.12);
  }

  song.chords.forEach((sym, bar) => {
    const b0 = bar * song.beatsPerBar;
    if (b0 >= until) return;
    const { root, iv } = chord(sym);
    if (song.style === "waltz") {
      bass(out, hz(root - 12), at(b0), beat * 2.6, 0.22, song.voice === "piano");
      for (const k of [1, 2]) {
        if (b0 + k >= until) break;
        iv.slice(0, 3).forEach((i, j) => {
          const f = hz(root + 12 + i);
          if (song.voice === "piano") piano(out, f, at(b0 + k) + j * 0.004, 0.06, 1.2);
          else voice(out, song.voice, f, at(b0 + k), 0.045);
        });
      }
    } else {
      bass(out, hz(root - 12), at(b0), beat, 0.26, true);
      bass(out, hz(root - 5), at(b0 + 2), beat, 0.2, true);
      for (let k = 0; k < 8; k++) {
        if (b0 + k / 2 >= until) break;
        sleigh(out, at(b0 + k / 2), k % 4 === 2 ? 0.07 : 0.025);
      }
      for (const k of [1, 3]) iv.slice(0, 3).forEach((i) => voice(out, "celesta", hz(root + 12 + i), at(b0 + k), 0.04));
    }
  });

  // Close on a held tonic so even a cut-short retake resolves.
  const last = chord(song.chords[song.chords.length - 1]);
  const endB = Math.min(until, song.end);
  last.iv.slice(0, 3).forEach((i, j) => voice(out, song.voice, hz(last.root + 12 + i), at(endB) + j * 0.03, 0.08));
  bass(out, hz(last.root - 12), at(endB), beat * 4, 0.2, false);
  out.gain.setValueAtTime(1, at(endB));
  out.gain.linearRampToValueAtTime(0, at(endB) + 3.2);
  const cleanup = setTimeout(() => out.disconnect(), (at(endB) - now() + 4) * 1000);

  return {
    start,
    beat,
    at,
    stop(fade = 0.8) {
      const t = now();
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + fade);
      clearTimeout(cleanup);
      setTimeout(() => out.disconnect(), fade * 1000 + 100);
    },
  };
}

// ── Foley ────────────────────────────────────────────────────────────────────

const ok = () => (ctx && !muted ? ctx : null);

export const sfx = {
  shutter(t = now()) {
    if (!ok()) return;
    burst(bus, t, 0.03, 0.55, "bandpass", 3200, 1.2);
    burst(bus, t + 0.065, 0.045, 0.45, "bandpass", 1700, 1.4);
    const o = ctx!.createOscillator(), g = ctx!.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    env(g.gain, t, 0.4, 0.002, 0.12);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.2);
  },
  count(t = now(), last = false) {
    if (!ok()) return;
    fm(bus, last ? 1568 : 1175, t, { ratio: 3.5, index: 0.6, decay: 0.5, gain: 0.08 });
  },
  clack(t = now()) {
    if (!ok()) return;
    burst(master, t, 0.018, 0.22, "highpass", 2400 + Math.random() * 800, 0.8);
    burst(master, t + 0.004, 0.03, 0.08, "bandpass", 600, 2);
  },
  thud(t = now(), weight = 1) {
    if (!ok()) return;
    const o = ctx!.createOscillator(), g = ctx!.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.2);
    env(g.gain, t, 0.85 * weight, 0.003, 0.22);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.3);
    burst(master, t, 0.09, 0.35 * weight, "lowpass", 420);
    burst(bus, t + 0.01, 0.14, 0.06 * weight, "bandpass", 900, 0.7);
  },
  motor(t = now(), dur = 0.34) {
    if (!ok()) return;
    const o = ctx!.createOscillator(), o2 = ctx!.createOscillator(), lp = ctx!.createBiquadFilter(), g = ctx!.createGain();
    o.type = "sawtooth";
    o2.type = "square";
    o.frequency.value = 92;
    o2.frequency.value = 184.7;
    lp.type = "lowpass";
    lp.frequency.value = 650;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.04);
    g.gain.setValueAtTime(0.07, t + dur - 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp);
    o2.connect(lp);
    lp.connect(g).connect(master);
    [o, o2].forEach((x) => (x.start(t), x.stop(t + dur + 0.05)));
    burst(master, t + dur - 0.02, 0.03, 0.12, "bandpass", 1400, 2); // detent click
  },
  slide(t = now(), dur = 0.6) {
    if (!ok()) return;
    const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
    s.buffer = noise;
    s.loop = true;
    f.type = "bandpass";
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1600, t + dur);
    f.Q.value = 0.6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(master);
    s.start(t);
    s.stop(t + dur + 0.05);
  },
  crack(t = now()) {
    if (!ok()) return;
    for (let i = 0; i < 6; i++) burst(master, t + i * 0.018 + Math.random() * 0.01, 0.015, 0.18, "highpass", 1800 + Math.random() * 2000);
    sfx.thud(t, 0.4);
  },
  tick(t = now()) {
    if (!ok()) return;
    fm(master, 2350, t, { ratio: 2, index: 0.3, decay: 0.08, gain: 0.03 });
  },
  chime(t = now()) {
    if (!ok()) return;
    [1568, 2349, 3136].forEach((f, i) => fm(bus, f, t + i * 0.09, { ratio: 3.5, index: 1, decay: 1.6, gain: 0.09 }));
  },
};
