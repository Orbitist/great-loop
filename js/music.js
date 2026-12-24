// The band. Everything is synthesised live from the patterns below, so the game always knows
// exactly which beat it is on. Works on any BaseAudioContext (the test renders it offline).
const hz = m => 440 * 2 ** ((m - 69) / 12);
const P = s => [...s.replace(/ /g, '')].map(c => c === 'x' ? 1 : c === 'o' ? .5 : 0);

// chords: [bass midi, ...voicing]; wob: cycles per beat; lead: [16th step, chord tone] over two bars
const STYLES = {
  dubstep: { k: P('x... ...o ..x. ....'), k2: P('x..x ...o ..x. ..o.'), s: P('.... .... x... ....'), h: P('x.o. x.ox x.o. x.oo') },
  house:   { k: P('x... x... x... x...'), k2: P('x... x... x... x.o.'), s: P('.... x... .... x...'), h: P('..x. ..x. ..x. o.x.') },
  dnb:     { k: P('x... .... ..x. ....'), k2: P('x.o. .... ..x. ....'), s: P('.... x... .... x...'), h: P('x.x. x.x. x.x. x.xo') },
};
export const SONGS = {
  golden:   { bpm: 140, style: 'dubstep', chords: [[37, 61, 65, 68, 72], [39, 63, 67, 70, 75], [41, 60, 65, 68, 72], [44, 60, 63, 68, 75]], wob: [2, 2, 3, 4, 1, 3, 4, 6], lead: [[0, 4], [3, 3], [6, 2], [8, 3], [11, 4], [14, 3], [16, 2], [19, 3], [22, 4], [24, 3], [27, 2], [30, 1]], arp: [1, 3, 2, 4, 3, 2, 4, 3], scale: [68, 70, 72, 75, 77] },
  violet:   { bpm: 172, style: 'dnb',     chords: [[41, 60, 65, 68, 72], [37, 61, 65, 68, 73], [44, 60, 63, 68, 72], [39, 58, 63, 67, 70]], wob: [2, 1, 2, 3, 2, 4, 3, 2], lead: [[0, 2], [4, 3], [6, 4], [12, 3], [16, 4], [20, 3], [22, 2], [28, 1]], arp: [1, 2, 3, 4, 2, 3, 4, 3], scale: [68, 70, 72, 75, 77] },
  twilight: { bpm: 145, style: 'dubstep', chords: [[36, 60, 64, 67, 71], [43, 59, 62, 67, 74], [38, 62, 66, 69, 74], [40, 59, 64, 67, 71]], wob: [1, 2, 3, 3, 2, 4, 6, 4], lead: [[0, 3], [3, 4], [6, 3], [10, 2], [12, 3], [16, 4], [19, 3], [22, 2], [24, 1], [28, 2]], arp: [1, 4, 2, 3, 4, 2, 3, 1], scale: [67, 69, 71, 74, 76] },
  moon:     { bpm: 120, style: 'house',   chords: [[38, 62, 66, 69, 73], [45, 61, 64, 69, 73], [42, 61, 66, 69, 73], [40, 59, 64, 68, 71]], wob: [2, 2, 2, 4, 2, 3, 2, 4], lead: [[0, 4], [6, 3], [12, 2], [16, 3], [22, 4], [26, 3], [28, 2]], arp: [1, 2, 4, 3, 2, 4, 3, 2], scale: [69, 71, 73, 76, 78] },
  dawn:     { bpm: 128, style: 'house',   chords: [[43, 59, 62, 67, 71], [45, 61, 64, 69, 73], [47, 62, 66, 71, 74], [42, 61, 66, 69, 73]], wob: [2, 2, 3, 2, 4, 2, 3, 4], lead: [[0, 3], [3, 2], [6, 3], [8, 4], [12, 3], [16, 4], [19, 3], [22, 2], [26, 3], [30, 4]], arp: [1, 3, 4, 2, 3, 4, 2, 3], scale: [74, 76, 78, 81, 83] },
};
const DROP_BARS = 8;
export const wobAt = (song, beat) => {
  const b = Math.floor(beat), r = SONGS[song].wob[((b % 8) + 8) % 8];
  return ((1 - Math.cos((beat - b) * r * Math.PI * 2)) / 2) ** 1.4;
};

export class Music {
  constructor(ctx) {
    this.ctx = ctx; this.muted = false; this.song = 'golden'; this.nextSong = null; this.level = 0; this.want = 0;
    this.segs = [{ t: 0, beat: 0, bpm: SONGS.golden.bpm, song: 'golden' }]; this.kicks = []; this.snares = []; this.levels = [{ t: 0, level: 0 }];
    this.barsLeft = 0; this.step = 0; this.nextT = 0; this.started = false; this.combo = 0;
    if (ctx) this.build();
  }
  build() {
    const c = this.ctx, g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16; 
    const lim = c.createWaveShaper(), lc = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2; lc[i] = Math.abs(x) < .6 ? x : Math.sign(x) * (.6 + .36 * Math.tanh((Math.abs(x) - .6) / .36)); } lim.curve = lc; const pre = g(.5, lim); lim.connect(c.destination); comp.connect(pre); // soft ceiling just under full scale
    this.master = g(.72, comp);
    this.duck = g(1, this.master);                       // everything melodic breathes around the kick
    this.drums = g(.9, this.master);
    const rate = c.sampleRate, len = Math.floor(rate * 1.9), ir = c.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.8; }
    const conv = c.createConvolver(); conv.buffer = ir; conv.connect(g(.5, this.duck)); this.rev = conv;
    this.noise = c.createBuffer(1, rate * 2, rate); { const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // echo for the plucks
    this.echo = c.createDelay(1); const fb = g(.38, this.echo); this.echo.connect(fb); this.echo.connect(g(.4, this.duck)); this.echo.connect(g(.25, this.rev));
    // pad
    this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 700; this.pad = g(.10, this.duck); this.padF.connect(this.pad); this.padF.connect(g(.12, this.rev));
    // wobble bass: detuned saws and a square, driven, then swept by the LFO
    const sh = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(3.2 * x); } sh.curve = cv; sh.oversample = '2x';
    this.wf = c.createBiquadFilter(); this.wf.type = 'lowpass'; this.wf.Q.value = 7; this.wf.frequency.value = 90;
    this.wform = c.createBiquadFilter(); this.wform.type = 'peaking'; this.wform.gain.value = 11; this.wform.Q.value = 2.5; this.wform.frequency.value = 700;
    this.wg = g(0, this.duck); sh.connect(this.wf); this.wf.connect(this.wform); this.wform.connect(this.wg);
    this.wo = [['sawtooth', -9, 2, .3], ['sawtooth', 9, 2, .3], ['square', 0, 1, .35]].map(([type, det, mul, vol]) => { const o = c.createOscillator(); o.type = type; o.detune.value = det; o.frequency.value = 55 * mul; o.connect(g(vol, sh)); o.start(); return { o, mul }; });
    this.sub = c.createOscillator(); this.subG = g(0, this.duck); this.sub.frequency.value = 55; this.sub.connect(this.subG); this.sub.start();
    // sea and wind bed
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; this.seaF = c.createBiquadFilter(); this.seaF.type = 'lowpass'; this.seaF.frequency.value = 420; this.seaG = g(.05, this.master); n.connect(this.seaF); this.seaF.connect(this.seaG); n.start();
  }
  start() { if (this.started) return; this.started = true; const t = this.ctx.currentTime + .12; this.nextT = t; this.step = 0; this.segs = [{ t, beat: 0, bpm: SONGS[this.song].bpm, song: this.song }]; this.tick(); }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .72, this.ctx.currentTime, .05); }
  setSong(s) { if (this.started) this.nextSong = s === this.song ? null : s; else { this.song = s; this.segs = [{ t: 0, beat: 0, bpm: SONGS[s].bpm, song: s }]; } }
  drop() { if (this.level >= 2 || this.pendingDrop) return false; this.pendingDrop = true; return true; }
  cancelDrop() { this.pendingDrop = false; if (this.level >= 2) this.barsLeft = Math.min(this.barsLeft, 1); }

  // ---- what the world reads each frame ----
  at(t) {
    let s = this.segs[0]; for (const q of this.segs) if (q.t <= t) s = q;
    const beat = s.beat + Math.max(-4, (t - s.t) * s.bpm / 60);
    let level = 0; for (const l of this.levels) if (l.t <= t) level = l.level;
    const last = a => { let r = -9; for (const x of a) if (x <= t) r = x; return t - r; };
    const env = (a, k) => { const d = last(a); return d < 0 ? 0 : Math.exp(-d * k); };
    // with no drums playing the sea still nods on every other beat
    const soft = Math.exp(-(((beat % 2) + 2) % 2) * 2.6) * .5;
    return { beat, bpm: s.bpm, song: s.song, level, pulse: Math.max(env(this.kicks, 6.5), level === 0 ? soft : 0), snare: env(this.snares, 7), wob: wobAt(s.song, beat) };
  }
  tick(ahead = .22) {
    if (!this.started) return; const now = this.ctx.currentTime;
    if (this.nextT < now - .3) { // the phone slept: skip whole beats rather than cramming them in
      const d = 60 / SONGS[this.song].bpm / 4, n = Math.ceil((now + .05 - this.nextT) / d / 16) * 16; this.step += n; this.nextT += n * d;
    }
    while (this.nextT < now + ahead) { this.play(this.step, this.nextT); this.nextT += 60 / SONGS[this.song].bpm / 4; this.step++; }
    for (const a of [this.kicks, this.snares]) while (a.length > 12) a.shift();
    while (this.levels.length > 6) this.levels.shift(); while (this.segs.length > 4) this.segs.shift();
  }
  setLevel(l, t) { if (l !== this.level) { this.level = l; this.levels.push({ t, level: l }); } }
  play(step, t) {
    const st = step % 16;
    if (st === 0) {
      if (this.nextSong && this.level < 2) { this.song = this.nextSong; this.nextSong = null; this.segs.push({ t, beat: step / 4, bpm: SONGS[this.song].bpm, song: this.song }); }
      if (this.level === 2) { this.setLevel(3, t); this.barsLeft = DROP_BARS; this.boom(t); }
      else if (this.level === 3) { if (--this.barsLeft <= 0) this.setLevel(Math.min(1, Math.max(1, this.want)), t); }
      else if (this.pendingDrop) { this.pendingDrop = false; this.setLevel(2, t); }
      else this.setLevel(this.want, t);
    }
    const S = SONGS[this.song], Y = STYLES[S.style], bar = Math.floor(step / 16), L = this.level, d16 = 60 / S.bpm / 4, dbar = d16 * 16;
    const span = S.style === 'dnb' ? 2 : 1, ch = S.chords[Math.floor(bar / span) % 4];
    this.chord = ch;
    if (st === 0) {
      this.echo.delayTime.setTargetAtTime(d16 * 3, t, .02);
      this.chordPad(ch, t, dbar, L);
      if (L === 2) this.riser(t, dbar);
      this.wg.gain.setTargetAtTime(L === 3 ? .30 : 0, t, .012);
      this.subG.gain.setTargetAtTime([.16, .30, 0, .34][L], t, .02);
      this.sub.frequency.setTargetAtTime(hz(ch[0]), t, .012);
      for (const { o, mul } of this.wo) o.frequency.setTargetAtTime(hz(ch[0]) * mul, t, .01);
    }
    if (st % 4 === 0 && L === 3) this.wobble(step / 4, t, d16 * 4, S);
    if (L === 1 || L === 3) {
      const k = (L === 3 ? Y.k2 : Y.k)[st]; if (k) this.kick(t, k * (L === 3 ? 1 : .8));
      if (Y.s[st]) this.snare(t, L === 3 ? 1 : .6);
      if (Y.h[st]) this.hat(t, Y.h[st] * (L === 3 ? .17 : .10), st % 8 === 6);
    } else if (L === 2) {
      const every = st < 8 ? 4 : st < 12 ? 2 : 1; if (st % every === 0 && st < 15) this.snare(t, .2 + st * .025, true);
    } else if (st === 0 && bar % 2 === 0) this.kick(t, .35);
    if (L !== 2 && st % 2 === 0) { const n = S.arp[(step / 2) % 8]; this.pluck(hz(ch[n] + 12), t, L === 3 ? .035 : .05 + (L ? .012 : 0)); }
    if (L === 3) {
      for (const [q, n] of S.lead) if (q === step % 32) this.lead(hz(ch[n] + 12), t, d16 * 2.6);
      if ('x..x..x...x..x..'[st] === 'x') this.stab(ch, t, d16 * 1.7);
    }
  }
  env(g, t, a, v, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); }
  osc(type, f, t, dur, out, det = 0) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(out); o.start(t); o.stop(t + dur); return o; }
  nz(t, dur, out, off = 0) { const n = this.ctx.createBufferSource(); n.buffer = this.noise; n.loop = true; n.connect(out); n.start(t, off); n.stop(t + dur); return n; }
  gain(...to) { const g = this.ctx.createGain(); g.gain.value = 0; to.forEach(x => g.connect(x)); return g; }
  filt(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  chordPad(ch, t, dur, L) {
    this.padF.frequency.setTargetAtTime([650, 1100, 2600, 2100][L], t, L === 2 ? dur * .5 : .3);
    this.pad.gain.setTargetAtTime([.13, .11, .10, .12][L], t, .1);
    for (const m of ch.slice(1)) for (const det of [-8, 7]) { const g = this.ctx.createGain(); g.connect(this.padF); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.32, t + .12); g.gain.setValueAtTime(.32, t + dur * .92); g.gain.linearRampToValueAtTime(0, t + dur + .25); this.osc('sawtooth', hz(m), t, dur + .3, g, det); }
  }
  pluck(f, t, v) { const g = this.gain(this.duck, this.echo); this.env(g, t, .004, v * 1.5, .32); this.osc('triangle', f, t, .4, g); const h = this.gain(this.duck); this.env(h, t, .002, v * .4, .1); this.osc('sine', f * 2, t, .15, h); }
  lead(f, t, dur) { const g = this.gain(this.duck, this.echo), b = this.filt('lowpass', 4200, .8, g); this.env(g, t, .012, .085, dur); for (const d of [-11, 0, 11]) this.osc('sawtooth', f, t, dur + .05, b, d); }
  stab(ch, t, dur) { const g = this.gain(this.duck, this.rev), b = this.filt('lowpass', 3600, .7, g); this.env(g, t, .006, .045, dur); for (const m of ch.slice(1)) for (const d of [-13, 13]) this.osc('sawtooth', hz(m), t, dur + .05, b, d); }
  kick(t, v) {
    this.kicks.push(t); const g = this.gain(this.drums); this.env(g, t, .002, .95 * v, .3); const o = this.osc('sine', 165, t, .34, g); o.frequency.exponentialRampToValueAtTime(46, t + .11);
    const c = this.gain(this.drums); this.env(c, t, .001, .28 * v, .022); this.osc('square', 1300, t, .03, c);
    const d = this.duck.gain; d.setTargetAtTime(1 - .62 * v, t, .006); d.setTargetAtTime(1, t + .07, .085);
  }
  snare(t, v, dry) {
    if (!dry) this.snares.push(t); const g = this.gain(...(dry ? [this.drums] : [this.drums, this.rev])), b = this.filt('highpass', 1500, .6, g); this.env(g, t, .001, .42 * v, dry ? .09 : .2); this.nz(t, .25, b, Math.random());
    const o = this.gain(this.drums); this.env(o, t, .001, .5 * v, .12); this.osc('triangle', 215, t, .16, o).frequency.exponentialRampToValueAtTime(165, t + .08);
  }
  hat(t, v, open) { const g = this.gain(this.drums), b = this.filt('highpass', 8200, .7, g); this.env(g, t, .001, v, open ? .16 : .035); this.nz(t, .2, b, Math.random()); }
  riser(t, dur) { const g = this.gain(this.duck, this.rev), b = this.filt('bandpass', 400, 1.6, g); g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.34, t + dur * .94); g.gain.linearRampToValueAtTime(0, t + dur); b.frequency.setValueAtTime(400, t); b.frequency.exponentialRampToValueAtTime(7500, t + dur); this.nz(t, dur, b); }
  boom(t) { const g = this.gain(this.master, this.rev); this.env(g, t, .004, .5, 1.3); this.osc('sine', 88, t, 1.4, g).frequency.exponentialRampToValueAtTime(34, t + 1); const c = this.gain(this.drums, this.rev), b = this.filt('highpass', 4500, .5, c); this.env(c, t, .002, .2, 1.4); this.nz(t, 1.5, b); }
  wobble(beat, t, dur, S) {
    const n = 48, cv = new Float32Array(n), fv = new Float32Array(n);
    for (let i = 0; i < n; i++) { const w = wobAt(this.song, beat + i / n); cv[i] = 85 + 2600 * w; fv[i] = 420 + 1100 * w; }
    try { this.wf.frequency.setValueCurveAtTime(cv, t, dur * .985); this.wform.frequency.setValueCurveAtTime(fv, t, dur * .985); } catch { /* a late frame overlapped; the next beat recovers */ }
  }
  // ---- sounds the player makes; lights land on the next 16th so collecting them plays a tune ----
  quant() { const d = 60 / SONGS[this.song].bpm / 4; let t = this.nextT; while (t - d > this.ctx.currentTime + .01) t -= d; return t; }
  light() {
    if (!this.started) return; const now = this.ctx.currentTime; this.combo = now - (this.lastLight || 0) < 2.2 ? this.combo + 1 : 0; this.lastLight = now;
    const s = SONGS[this.song].scale, i = this.combo % 10, k = i < 5 ? i : 9 - i, m = s[k] + 12 * (Math.floor(this.combo / 10) % 2), t = this.quant();
    const g = this.gain(this.master, this.echo); this.env(g, t, .003, .16, .7); this.osc('sine', hz(m), t, .8, g); const h = this.gain(this.master); this.env(h, t, .002, .05, .25); this.osc('sine', hz(m) * 3.01, t, .3, h);
  }
  chime(good = true) { if (!this.started) return; const t = this.quant(), ch = this.chord || SONGS[this.song].chords[0]; (good ? [1, 2, 3, 4] : [3, 1]).forEach((n, i) => { const g = this.gain(this.master, this.rev); this.env(g, t + i * .07, .004, .13, .9); this.osc('triangle', hz(ch[n] + (good ? 12 : 0)), t + i * .07, 1, g); }); }
  splash(v) { if (!this.started) return; const t = this.ctx.currentTime, g = this.gain(this.master), b = this.filt('bandpass', 900, .7, g); this.env(g, t, .01, .26 * v, .5); b.frequency.setValueAtTime(1500, t); b.frequency.exponentialRampToValueAtTime(300, t + .5); this.nz(t, .6, b, Math.random()); }
  wind(speed) { if (!this.started) return; this.seaG.gain.setTargetAtTime(.025 + speed * .0022, this.ctx.currentTime, .3); this.seaF.frequency.setTargetAtTime(320 + speed * 32, this.ctx.currentTime, .3); }
}
