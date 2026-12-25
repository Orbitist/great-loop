// The band. Everything is synthesised live from the patterns below, so the game always knows
// exactly which beat it is on. Works on any BaseAudioContext (the test renders it offline).
const hz = m => 440 * 2 ** ((m - 69) / 12);
const P = s => [...s.replace(/ /g, '')].map(c => c === 'x' ? 1 : c === 'o' ? .5 : 0);

// chords: [bass midi, ...voicing]; wob: cycles per beat; lead: [16th step, chord tone] over two bars
const STYLES = {
  dubstep: { k: P('x... ...o ..x. ....'), k2: P('x..x ...o ..x. ..o.'), s: P('.... .... x... ....'), h: P('x.o. x.ox x.o. x.oo') },
  house:   { k: P('x... x... x... x...'), k2: P('x... x... x... x.o.'), s: P('.... x... .... x...'), h: P('..x. ..x. ..x. o.x.') },
  // the wispy ones: hand percussion, breathy leads, a plucked bass, and a drop that floats rather than growls
  tropic:  { soft: 1, k: P('x... x... x... x...'), k2: P('x... x... x... x..o'), s: P('.... x... .... x...'), h: P('o.xo o.xo o.xo o.xx'), c: P('x..x ..x. ..x. x..o'), b: P('x..x ..x. x..x ..x.') },
  dembow:  { soft: 1, k: P('x... x... x... x...'), k2: P('x..o x... x..o x...'), s: P('...x ..x. ...x ..x.'), h: P('x.o. x.o. x.o. x.oo'), c: P('..x. ...x ..x. x...'), b: P('x..x ..x. x... ..x.') },
  garage:  { soft: 1, k: P('x... .... ..x. ....'), k2: P('x..o .... ..x. .o..'), s: P('.... x... .... x...'), h: P('x.ox .ox. x.ox .oxo'), c: P('...x .... x..x ....'), b: P('x... ..x. ..x. ...x') },
  future:  { soft: 1, k: P('x... .... ..x. ....'), k2: P('x..x .... ..x. ..x.'), s: P('.... .... x... ....'), h: P('x.x. x.xx x.x. xxxx'), c: P('.... x... .... ..x.'), b: P('x... ..x. .... x...') },
  chill:   { soft: 1, k: P('x... .... x.o. ....'), k2: P('x..o .... x.x. ....'), s: P('.... x... .... x...'), h: P('o.x. o.xo o.x. o.xo'), c: P('..x. ...x .x.. ..x.'), b: P('x... ..x. x... ...x') },
  waltz:   { soft: 1, waltz: 1, k: P(''), s: P(''), h: P('') }, metal: { metal: 1, k: P(''), s: P(''), h: P('') },
  dnb:     { k: P('x... .... ..x. ....'), k2: P('x.o. .... ..x. ....'), s: P('.... x... .... x...'), h: P('x.x. x.x. x.x. x.xo') },
};
export const SONGS = {
  golden:   { name: 'Golden Hour', bpm: 140, style: 'dubstep', chords: [[37, 61, 65, 68, 72], [39, 63, 67, 70, 75], [41, 60, 65, 68, 72], [44, 60, 63, 68, 75]], wob: [2, 2, 3, 4, 1, 3, 4, 6], lead: [[0, 4], [3, 3], [6, 2], [8, 3], [11, 4], [14, 3], [16, 2], [19, 3], [22, 4], [24, 3], [27, 2], [30, 1]], arp: [1, 3, 2, 4, 3, 2, 4, 3], scale: [68, 70, 72, 75, 77] },
  violet:   { name: 'Violet Rush', bpm: 172, style: 'dnb',     chords: [[41, 60, 65, 68, 72], [37, 61, 65, 68, 73], [44, 60, 63, 68, 72], [39, 58, 63, 67, 70]], wob: [2, 1, 2, 3, 2, 4, 3, 2], lead: [[0, 2], [4, 3], [6, 4], [12, 3], [16, 4], [20, 3], [22, 2], [28, 1]], arp: [1, 2, 3, 4, 2, 3, 4, 3], scale: [68, 70, 72, 75, 77] },
  twilight: { name: 'Blue Voltage', bpm: 145, style: 'dubstep', chords: [[36, 60, 64, 67, 71], [43, 59, 62, 67, 74], [38, 62, 66, 69, 74], [40, 59, 64, 67, 71]], wob: [1, 2, 3, 3, 2, 4, 6, 4], lead: [[0, 3], [3, 4], [6, 3], [10, 2], [12, 3], [16, 4], [19, 3], [22, 2], [24, 1], [28, 2]], arp: [1, 4, 2, 3, 4, 2, 3, 1], scale: [67, 69, 71, 74, 76] },
  moon:     { name: 'Moon Glide', bpm: 120, style: 'house',   chords: [[38, 62, 66, 69, 73], [45, 61, 64, 69, 73], [42, 61, 66, 69, 73], [40, 59, 64, 68, 71]], wob: [2, 2, 2, 4, 2, 3, 2, 4], lead: [[0, 4], [6, 3], [12, 2], [16, 3], [22, 4], [26, 3], [28, 2]], arp: [1, 2, 4, 3, 2, 4, 3, 2], scale: [69, 71, 73, 76, 78] },
  dawn:     { name: 'First Light', bpm: 128, style: 'house',   chords: [[43, 59, 62, 67, 71], [45, 61, 64, 69, 73], [47, 62, 66, 71, 74], [42, 61, 66, 69, 73]], wob: [2, 2, 3, 2, 4, 2, 3, 4], lead: [[0, 3], [3, 2], [6, 3], [8, 4], [12, 3], [16, 4], [19, 3], [22, 2], [26, 3], [30, 4]], arp: [1, 3, 4, 2, 3, 4, 2, 3], scale: [74, 76, 78, 81, 83] },
  lagoon:   { name: 'Lagoon Glass', bpm: 104, style: 'dembow', voice: 'flute', keys: 'marimba', chords: [[44, 60, 63, 67, 72], [46, 62, 65, 70, 74], [43, 58, 62, 65, 70], [36, 60, 63, 67, 70]], wob: [1, 1, 2, 1, 1, 2, 1, 2], lead: [[0, 4], [3, 3], [6, 4], [10, 2], [16, 3], [19, 4], [22, 3], [26, 1]], chop: 'x..x..x...x.x...', arp: [1, 3, 2, 4, 3, 4, 2, 3], scale: [70, 72, 75, 77, 79] },
  coral:    { name: 'Coral Steps', bpm: 108, style: 'tropic', voice: 'vox', keys: 'pan', chords: [[43, 59, 62, 66, 69], [45, 61, 64, 69, 71], [35, 59, 62, 66, 69], [42, 57, 61, 64, 69]], wob: [1, 1, 1, 2, 1, 1, 2, 2], lead: [[0, 3], [2, 4], [6, 3], [8, 2], [14, 3], [16, 4], [22, 3], [24, 2], [28, 1]], chop: 'x..x..x..x..x.x.', arp: [2, 4, 3, 1, 4, 2, 3, 4], scale: [69, 71, 74, 76, 78] },
  skylark:  { name: 'Skylark', bpm: 118, style: 'tropic', voice: 'vox', keys: 'harp', chords: [[45, 61, 64, 68, 73], [47, 63, 66, 71, 75], [37, 61, 64, 68, 71], [40, 59, 64, 68, 71]], wob: [1, 2, 1, 2, 1, 2, 1, 4], lead: [[0, 4], [4, 3], [7, 4], [12, 3], [16, 2], [19, 3], [22, 4], [28, 3]], chop: 'x..x..x.x..x..x.', arp: [1, 2, 3, 4, 3, 4, 2, 3], scale: [71, 73, 76, 78, 80] },
  updraft:  { name: 'Updraft', bpm: 126, style: 'tropic', voice: 'saw', keys: 'glass', chords: [[38, 62, 65, 69, 72], [46, 62, 65, 69, 74], [41, 60, 65, 69, 72], [36, 60, 64, 67, 74]], wob: [2, 1, 2, 2, 2, 1, 2, 4], lead: [[0, 3], [3, 4], [6, 3], [8, 4], [14, 2], [16, 3], [19, 4], [24, 3], [30, 2]], chop: 'x.x..x..x.x..x..', arp: [1, 4, 3, 4, 2, 4, 3, 2], scale: [69, 72, 74, 77, 79] },
  petals:   { name: 'Petal Drift', bpm: 96, style: 'chill', voice: 'flute', keys: 'harp', chords: [[47, 59, 63, 66, 70], [37, 61, 65, 68, 73], [46, 58, 61, 65, 68], [39, 58, 63, 66, 70]], wob: [1, 1, 1, 1, 1, 2, 1, 1], lead: [[0, 4], [4, 3], [6, 2], [12, 3], [16, 4], [20, 3], [23, 2], [26, 3]], chop: 'x...x..x....x...', arp: [1, 3, 4, 3, 2, 4, 3, 4], scale: [66, 68, 70, 73, 75] },
  lanterns: { name: 'Lantern Bay', bpm: 100, style: 'dembow', voice: 'vox', keys: 'marimba', chords: [[41, 60, 64, 67, 72], [43, 59, 62, 67, 71], [40, 59, 62, 64, 67], [45, 60, 64, 67, 72]], wob: [1, 1, 2, 1, 1, 1, 2, 3], lead: [[0, 4], [3, 3], [8, 4], [11, 3], [14, 2], [16, 3], [22, 4], [27, 3]], chop: 'x..x...x..x.x...', arp: [3, 1, 4, 2, 3, 4, 1, 2], scale: [67, 69, 72, 74, 76] },
  frost:    { name: 'Frost Choir', bpm: 130, style: 'garage', voice: 'vox', keys: 'glass', chords: [[40, 59, 63, 66, 71], [42, 58, 61, 66, 70], [44, 59, 63, 66, 71], [39, 58, 61, 66, 70]], wob: [1, 2, 1, 1, 2, 1, 1, 2], lead: [[0, 4], [6, 3], [10, 4], [16, 3], [19, 2], [26, 3]], chop: 'x..x....x.x..x..', arp: [4, 2, 3, 4, 1, 3, 2, 4], scale: [71, 73, 75, 78, 80] },
  glowcap:  { name: 'Glowcap', bpm: 150, style: 'future', voice: 'flute', keys: 'glass', chords: [[46, 58, 62, 65, 69], [36, 60, 64, 67, 72], [45, 57, 60, 64, 67], [38, 57, 62, 65, 69]], wob: [1, 2, 3, 2, 1, 2, 4, 3], lead: [[0, 4], [6, 3], [8, 4], [12, 2], [16, 3], [22, 4], [26, 3], [28, 2]], chop: 'x..x..x.....x.x.', arp: [1, 3, 2, 4, 2, 3, 4, 3], scale: [69, 72, 74, 77, 79] },
  giants:   { name: 'Slow Giants', bpm: 92, style: 'chill', voice: 'saw', keys: 'pan', chords: [[36, 60, 64, 67, 71], [38, 62, 66, 69, 74], [40, 59, 64, 67, 71], [43, 59, 62, 67, 74]], wob: [1, 2, 1, 2, 3, 2, 1, 4], lead: [[0, 3], [4, 4], [10, 3], [12, 2], [16, 4], [22, 3], [26, 2], [28, 3]], chop: 'x..x..x...x..x..', arp: [1, 2, 4, 3, 1, 3, 4, 2], scale: [67, 69, 71, 74, 76] },
  starfall: { name: 'Starfall', bpm: 112, style: 'tropic', voice: 'flute', keys: 'pan', chords: [[37, 61, 65, 68, 72], [39, 63, 67, 70, 75], [41, 60, 65, 68, 72], [44, 60, 63, 68, 72]], wob: [1, 1, 2, 1, 1, 2, 1, 2], lead: [[0, 3], [3, 4], [6, 3], [12, 4], [16, 3], [18, 2], [22, 3], [28, 4]], chop: 'x..x..x...x..x.x', arp: [3, 4, 2, 4, 1, 3, 2, 4], scale: [68, 70, 72, 75, 77] },
  // under the giants. Riff letters: digits are palm mutes, capitals ring out, both count semitones up from a low B
  undertow: { name: 'Undertow', bpm: 180, style: 'metal', root: 35, chords: [[35, 54, 59, 62, 66]], wob: [1, 1, 1, 1, 1, 1, 1, 1], lead: [], arp: [1, 2, 3, 4, 1, 2, 3, 4], scale: [59, 60, 62, 65, 66],
    riff: ['0.000.000.00B...', '0.000.000.00G.F.', '0.000.000.00B...', 'D...C...B...G...', '0.000.000.00B...', '0.000.000.00G.F.', '000.000.000.000.', 'G...F...B...B...'], blast: ['A', 'B', 'G', 'F', 'A', 'D', 'B', 'G'] },
  // and what they wanted all along. Three beats to the bar; tune: [bar, 16th, note, length]
  waltz:    { name: 'The Giants’ Waltz', bpm: 88, bar: 12, style: 'waltz', chords: [[43, 59, 62, 67, 71], [40, 59, 62, 64, 67], [36, 60, 64, 67, 71], [38, 57, 62, 66, 69], [47, 59, 62, 66, 71], [40, 59, 64, 67, 71], [45, 60, 64, 67, 72], [38, 60, 62, 66, 69]], wob: [1, 1, 1, 1, 1, 1, 1, 1], lead: [], arp: [1, 2, 3, 4, 3, 2, 3, 4], scale: [67, 69, 71, 74, 76],
    tune: [[0, 0, 74, 8], [0, 8, 71, 4], [1, 0, 76, 4], [1, 4, 74, 4], [1, 8, 71, 4], [2, 0, 72, 8], [2, 8, 76, 4], [3, 0, 74, 12], [4, 0, 78, 8], [4, 8, 74, 4], [5, 0, 76, 4], [5, 4, 79, 4], [5, 8, 76, 4], [6, 0, 72, 6], [6, 6, 74, 2], [6, 8, 76, 4], [7, 0, 69, 8], [7, 8, 72, 4]] },
  halo:     { name: 'Halo', bpm: 86, style: 'chill', voice: 'vox', keys: 'glass', chords: [[42, 61, 64, 66, 73], [38, 61, 66, 69, 73], [45, 61, 64, 68, 73], [40, 59, 64, 68, 71]], wob: [1, 1, 1, 1, 1, 1, 1, 2], lead: [[0, 4], [6, 3], [12, 4], [16, 2], [24, 3]], chop: 'x.....x...x.....', arp: [1, 4, 2, 3, 4, 3, 2, 4], scale: [69, 71, 73, 76, 78] },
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
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = .4; this.lp.connect(comp); this.master = g(.72, this.lp); // the lowpass is the water over your head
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
    // two guitar amps, one each side: into a hard clip, out through a dull speaker
    const hard = new Float32Array(1024); for (let i = 0; i < 1024; i++) hard[i] = Math.tanh((i / 512 - 1) * 9);
    this.amps = [-.75, .75].map(p => { const pan = c.createStereoPanner(); pan.pan.value = p; pan.connect(g(.17, this.master)); const top = this.filt('lowpass', 4300, .7, pan), bite = this.filt('peaking', 2100, 1, top), scoop = this.filt('peaking', 620, .9, bite), w = c.createWaveShaper(); bite.gain.value = 5; scoop.gain.value = -7; w.curve = hard; w.oversample = '2x'; w.connect(scoop); return this.filt('highpass', 70, .7, w); });
    // sea and wind bed
    const n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; this.seaF = c.createBiquadFilter(); this.seaF.type = 'lowpass'; this.seaF.frequency.value = 420; this.seaG = g(.05, this.master); n.connect(this.seaF); this.seaF.connect(this.seaG); n.start();
  }
  start() { if (this.started) return; this.started = true; const t = this.ctx.currentTime + .12; this.nextT = t; this.step = this.base = this.beat0 = 0; this.segs = [{ t, beat: 0, bpm: SONGS[this.song].bpm, song: this.song }]; this.tick(); }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .72, this.ctx.currentTime, .05); }
  setSong(s, now = false) { if (this.started) { this.nextSong = s === this.song ? null : s; this.now = now && !!this.nextSong; } else { this.song = s; this.segs = [{ t: 0, beat: 0, bpm: SONGS[s].bpm, song: s }]; } }
  drop() { if (this.level >= 2 || this.pendingDrop || STYLES[SONGS[this.song].style].metal) return false; this.pendingDrop = true; return true; }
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
      const d = 60 / SONGS[this.song].bpm / 4, B = SONGS[this.song].bar || 16, n = Math.ceil((now + .05 - this.nextT) / d / B) * B; this.step += n; this.nextT += n * d;
    }
    while (this.nextT < now + ahead) { this.play(this.step, this.nextT); this.nextT += 60 / SONGS[this.song].bpm / 4; this.step++; }
    for (const a of [this.kicks, this.snares]) while (a.length > 12) a.shift();
    while (this.levels.length > 6) this.levels.shift(); while (this.segs.length > 4) this.segs.shift();
  }
  setLevel(l, t) { if (l !== this.level) { this.level = l; this.levels.push({ t, level: l }); } }
  play(abs, t) { // steps are counted from where the song came in, so a song can have bars of its own length
    let step = abs - (this.base || 0), B = SONGS[this.song].bar || 16, st = step % B; const raw = STYLES[SONGS[this.song].style].metal;
    const enter = () => { const u = B / 4, beat = Math.ceil(((this.beat0 || 0) + step / 4) / u - .001) * u; this.base = abs; this.beat0 = beat; step = st = 0; this.segs.push({ t, beat, bpm: SONGS[this.song].bpm, song: this.song }); };
    if (this.restart) { this.restart = false; enter(); }
    if (st === 0) {
      if (this.nextSong && (this.level < 2 || raw) && !this.pendingDrop && (this.now || (step / B) % 4 === 0)) { this.now = false; if (raw) this.setLevel(Math.min(1, this.level), t); this.sweep(t); this.song = this.nextSong; this.nextSong = null; B = SONGS[this.song].bar || 16; enter(); }
      if (STYLES[SONGS[this.song].style].metal) this.setLevel(this.want, t);
      else if (this.level === 2) { this.setLevel(3, t); this.barsLeft = DROP_BARS; this.boom(t); }
      else if (this.level === 3) { if (--this.barsLeft <= 0) this.setLevel(Math.min(1, Math.max(1, this.want)), t); }
      else if (this.pendingDrop) { this.pendingDrop = false; this.setLevel(2, t); }
      else this.setLevel(this.want, t);
    }
    const S = SONGS[this.song], Y = STYLES[S.style], bar = Math.floor(step / B), L = this.level, d16 = 60 / S.bpm / 4, dbar = d16 * B;
    const span = S.style === 'dnb' ? 2 : 1, ch = S.chords[Math.floor(bar / span) % S.chords.length];
    this.chord = ch; if (Y.metal) return this.metal(S, bar, st, t, L, d16); if (Y.waltz) return this.waltz(S, ch, bar, st, t, L, d16, dbar);
    if (st === 0) {
      this.echo.delayTime.setTargetAtTime(d16 * 3, t, .02);
      this.chordPad(ch, t, dbar, L);
      if (L === 2) this.riser(t, dbar);
      this.wg.gain.setTargetAtTime(L === 3 && !Y.soft ? .30 : 0, t, .012);
      this.subG.gain.setTargetAtTime((Y.soft ? [.12, .15, 0, .2] : [.16, .30, 0, .34])[L], t, .02); if (Y.soft && L < 3) this.breath(t, dbar, hz(ch[4]), [.045, .035, .05][L]);
      this.sub.frequency.setTargetAtTime(hz(ch[0]), t, .012);
      for (const { o, mul } of this.wo) o.frequency.setTargetAtTime(hz(ch[0]) * mul, t, .01);
    }
    if (st % 4 === 0 && L === 3 && !Y.soft) this.wobble((this.beat0 || 0) + step / 4, t, d16 * 4, S);
    if (L === 1 || L === 3) {
      const k = (L === 3 ? Y.k2 : Y.k)[st]; if (k) this.kick(t, k * (L === 3 ? 1 : .8));
      if (Y.s[st]) Y.soft ? this.clap(t, L === 3 ? 1.7 : 1) : this.snare(t, L === 3 ? 1 : .6); if (Y.c?.[st]) this.conga(t, Y.c[st] * (L === 3 ? .26 : .2), st % 3); if (Y.b?.[st]) this.pluckBass(hz(ch[0] < 40 ? ch[0] + 12 : ch[0]), t, d16 * 2.6, L === 3 ? .5 : .27);
      if (Y.h[st]) this.hat(t, Y.h[st] * (L === 3 ? .17 : .10) * (Y.soft ? 1.5 : 1), st % 8 === 6);
    } else if (L === 2) {
      const every = st < 8 ? 4 : st < 12 ? 2 : 1; if (st % every === 0 && st < 15) this.snare(t, .2 + st * .025, true);
    } else if (st === 0 && bar % 2 === 0) this.kick(t, .35);
    if (L !== 2 && st % 2 === 0) { const n = S.arp[(step / 2) % 8], v = L === 3 ? .035 : .05 + (L ? .012 : 0), f = hz(ch[n] + 12); S.keys ? this.keys(S.keys, f, t, v * (st % 4 ? 1.5 : 2) * (L === 3 ? 1.5 : 1)) : this.pluck(f, t, v); }
    // the tune drifts in quietly every other eight bars, so sailing along has a melody too
    if (Y.soft && L < 2 && bar % 8 >= (L ? 2 : 4)) for (const [q, n] of S.lead) if (q === step % 32 && (L || q % 8 === 0)) this.voice(S.voice, hz(ch[n] + (S.voice === 'vox' ? 0 : 12)), t, d16 * 4, L ? .5 : .34);
    if (L === 3) {
      for (const [q, n] of S.lead) if (q === step % 32) S.voice ? this.voice(S.voice, hz(ch[n] + 12), t, d16 * 3.2, 1.55) : this.lead(hz(ch[n] + 12), t, d16 * 2.6);
      if ((S.chop || 'x..x..x...x..x..')[st] === 'x') this.stab(ch, t, d16 * (Y.soft ? 2.4 : 1.7), Y.soft ? .16 : .045);
    }
  }
  // ---- under the giants ----
  metal(S, bar, st, t, L, d) { // 0 a slow toll, 1 the riff, 3 flat out
    const R = S.root; if (st === 0) { this.wg.gain.setTargetAtTime(0, t, .02); this.subG.gain.setTargetAtTime(.16, t, .02); this.sub.frequency.setTargetAtTime(hz(R), t, .01); this.echo.delayTime.setTargetAtTime(d * 3, t, .02); }
    const beat = v => { this.kicks.push(t); this.thud(t, v); };
    if (L === 0 || L === 2) { if (st === 0) { this.gtr(R + (bar % 4 === 3 ? 1 : 0), t, d * 15, .8); beat(1); this.bell(t, .1); } else if (st === 8) { this.kicks.push(t); this.thud(t, .5); } return; }
    if (L === 1) {
      const c = S.riff[bar % 8][st], open = c >= 'A' && c <= 'Z', n = open ? c.charCodeAt(0) - 65 : +c; if (c !== '.') { this.gtr(R + n, t, open ? d * 3.6 : d * .85, open ? 1 : .9, !open); if (st % 8) this.thud(t, .62); }
      if (st === 0) beat(1); if (st === 8) { this.snares.push(t); this.kicks.push(t); this.crack(t, 1); } if (st % 4 === 0) this.china(t, st === 0 && bar % 2 === 0 ? .2 : .085); if (bar % 4 === 1 && st === 0) this.growl(t, d * 13, 1); if (bar % 4 === 3 && st === 8) this.growl(t, d * 7, 1.25);
    } else {
      const n = S.blast[Math.floor(bar / 1) % 8].charCodeAt(0) - 65; this.gtr(R + n, t, d * .95, .9); if (st % 2 === 0) this.squeal(hz(R + 36 + [n, n + 3, n + 1, n + 7][Math.floor(st / 4)]), t, d * 1.8);
      st % 8 ? this.thud(t, .55) : beat(1); if (st % 4 === 2) { this.snares.push(t); this.crack(t, .7); } if (st % 4 === 0) this.china(t, st === 0 ? .22 : .1); if (bar % 2 === 0 && st === 0) this.growl(t, d * 26, 1.15);
    }
  }
  gtr(m, t, dur, v, mute) { this.amps.forEach((a, i) => { const g = this.gain(a), b = this.filt('lowpass', mute ? 620 : 2600, .8, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * v, t + .003); g.gain.setTargetAtTime(mute ? 0 : .2 * v, t + (mute ? .035 : dur * .5), mute ? .028 : .1); g.gain.setTargetAtTime(0, t + dur, .012); for (const k of [0, 7, 12]) this.osc('sawtooth', hz(m + k), t, dur + .08, b, (i ? 9 : -9) + k * .4); }); }
  thud(t, v) { const g = this.gain(this.drums); this.env(g, t, .001, .8 * v, .13); this.osc('sine', 190, t, .17, g).frequency.exponentialRampToValueAtTime(48, t + .05); const c = this.gain(this.drums); this.env(c, t, .001, .3 * v, .014); this.osc('square', 2900, t, .02, c); }
  crack(t, v) { const g = this.gain(this.drums, this.rev), b = this.filt('bandpass', 2300, .6, g); this.env(g, t, .001, 1.6 * v, .16); this.nz(t, .2, b, Math.random()); const o = this.gain(this.drums); this.env(o, t, .001, .7 * v, .1); this.osc('triangle', 260, t, .13, o).frequency.exponentialRampToValueAtTime(180, t + .06); }
  china(t, v) { const g = this.gain(this.drums, this.rev), b = this.filt('bandpass', 5600, .5, g); this.env(g, t, .001, v, .32); this.nz(t, .36, b, Math.random()); }
  growl(t, dur, v) { // a throat full of gravel: a low saw and noise, chopped fast, through a mouth that opens and shuts
    const out = this.gain(this.master, this.rev), chop = this.ctx.createGain(); chop.gain.value = .5; chop.connect(out); out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.85 * v, t + .06); out.gain.setValueAtTime(.85 * v, t + dur * .75); out.gain.linearRampToValueAtTime(0, t + dur); const lf = this.ctx.createGain(); lf.gain.value = .5; lf.connect(chop.gain); this.osc('sawtooth', 31, t, dur, lf);
    const A = this.filt('bandpass', 420, 3, chop), B = this.filt('bandpass', 1050, 4, chop); A.frequency.setValueAtTime(330, t); A.frequency.linearRampToValueAtTime(640, t + dur * .3); A.frequency.linearRampToValueAtTime(300, t + dur); B.frequency.setValueAtTime(900, t); B.frequency.linearRampToValueAtTime(1350, t + dur * .3); B.frequency.linearRampToValueAtTime(760, t + dur);
    for (const f of [61, 64.5]) { const o = this.osc('sawtooth', f * 1.1, t, dur, A); o.frequency.linearRampToValueAtTime(f * .86, t + dur); o.connect(B); } this.nz(t, dur, A, Math.random()).connect(B);
  }
  squeal(f, t, dur) { const g = this.gain(this.master, this.echo), b = this.filt('lowpass', 3800, .8, g); this.env(g, t, .004, .045, dur); this.osc('sawtooth', f, t, dur + .05, b, -7); this.osc('square', f, t, dur + .05, b, 7); }
  bell(t, v) { for (const [k, w, d] of [[1, 1, 3], [2.02, .6, 2], [2.76, .5, 1.4], [5.4, .25, .7]]) { const g = this.gain(this.master, this.rev); this.env(g, t, .003, v * w, d); this.osc('sine', 123.5 * k, t, d + .1, g); } }
  // ---- and over them, at last ----
  waltz(S, ch, bar, st, t, L, d, dbar) {
    if (st === 0) { this.wg.gain.setTargetAtTime(0, t, .02); this.echo.delayTime.setTargetAtTime(d * 4, t, .02); this.chordPad(ch, t, dbar, L === 3 ? 1 : 0); this.subG.gain.setTargetAtTime([.08, .1, 0, .15][L], t, .05); this.sub.frequency.setTargetAtTime(hz(ch[0]), t, .02); this.pluckBass(hz(ch[0] < 40 ? ch[0] + 12 : ch[0]), t, d * 6, L ? .3 : .22); this.kick(t, L === 3 ? .5 : .28); if (L === 2) this.riser(t, dbar); }
    if (st === 4 || st === 8) { for (const m of ch.slice(1)) this.keys('harp', hz(m), t + (m % 3) * .008, L ? .12 : .085); if (L) this.hat(t, .05, true); if (L === 3) this.stab(ch, t, d * 2.5, .05); }
    if (st % 2 === 0 && L) this.keys('glass', hz(ch[S.arp[(st / 2) % 8]] + 24), t, .014);
    for (const [b, q, m, len] of S.tune) if (b === bar % 8 && q === st) { const v = L === 3 ? 1.5 : L ? .95 : .7, pass = Math.floor(bar / 8) % 2; this.voice(pass ? 'vox' : 'flute', hz(m), t, d * len * .95, v); if (L || pass) this.voice('saw', hz(m - 12), t, d * len * .95, v * .4); }
  }
  // ---- the water over your head, and noises from under it ----
  muffle(f, s = .4) { this.lp?.frequency.setTargetAtTime(f, this.ctx.currentTime, s); }
  hush(song, secs) { if (!this.started) return void this.setSong(song, true); const t = this.ctx.currentTime, G = this.master.gain; G.cancelScheduledValues(t); G.setTargetAtTime(0, t, .09); this.setSong(song, true); clearTimeout(this.hq); this.hq = setTimeout(() => { this.restart = true; G.setTargetAtTime(this.muted ? 0 : .72, this.ctx.currentTime, .5); }, secs * 1000); }
  ping(good) { if (!this.started) return; const t = this.ctx.currentTime + .005; for (const [f, v, d] of good ? [[1480, .2, .7], [740, .16, .5], [2217, .09, .35]] : [[620, .16, .25]]) { const g = this.gain(this.master, this.rev, this.echo); this.env(g, t, .002, v, d); this.osc('sine', f * 1.06, t, d + .1, g).frequency.exponentialRampToValueAtTime(f, t + .05); } }
  zap() { if (!this.started) return; const t = this.ctx.currentTime, g = this.gain(this.master, this.rev), b = this.filt('bandpass', 2600, 1.5, g); this.env(g, t, .002, .5, .4); this.nz(t, .45, b, Math.random()); const o = this.osc('square', 90, t, .4, b); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(35, t + .4); }
  screech(old) { if (!this.started) return; const t = this.ctx.currentTime, d = old ? 2 : .55, g = this.gain(this.master, this.rev), b = this.filt('bandpass', old ? 900 : 2200, 3, g), f = old ? 420 : 1500; this.env(g, t, .02, .3, d); const o = this.osc('sawtooth', f, t, d + .1, b), l = this.gain(o.frequency); l.gain.value = f * .3; this.osc('sine', old ? 17 : 38, t, d + .1, l); o.frequency.exponentialRampToValueAtTime(f * .25, t + d); }
  groan() { if (!this.started) return; this.growl(this.ctx.currentTime + .01, 1.8, .9); }
  toll() { if (this.started) this.bell(this.ctx.currentTime + .01, .2); }
  // ---- the wispy instruments ----
  keys(kind, f, t, v) {
    if (kind === 'marimba') { const g = this.gain(this.duck, this.echo); this.env(g, t, .003, v * 2, .28); this.osc('sine', f, t, .35, g); const h = this.gain(this.duck); this.env(h, t, .001, v * .8, .05); this.osc('sine', f * 3.93, t, .08, h); }
    else if (kind === 'pan') { const g = this.gain(this.duck, this.echo); this.env(g, t, .004, v * 1.5, .42); this.osc('sine', f, t, .5, g); this.osc('sine', f, t, .5, g, 9); const h = this.gain(this.duck, this.rev); this.env(h, t, .006, v * .7, .22); this.osc('sine', f * 2.005, t, .3, h); this.osc('sine', f * 3.01, t, .16, h); }
    else if (kind === 'glass') { const g = this.gain(this.duck, this.echo, this.rev), c = this.osc('sine', f, t, .75, g), k = this.ctx.createGain(); this.env(g, t, .003, v * 1.25, .6); k.gain.setValueAtTime(f * 1.4, t); k.gain.exponentialRampToValueAtTime(f * .02, t + .3); k.connect(c.frequency); this.osc('sine', f * 3.5, t, .4, k); }
    else { const g = this.gain(this.duck, this.echo); this.env(g, t, .004, v * 1.4, .5); this.osc('triangle', f, t, .6, g); const h = this.gain(this.duck, this.rev); this.env(h, t, .002, v * .45, .2); this.osc('sine', f * 2, t, .3, h, 6); }
  }
  voice(kind, f, t, dur, v) {
    if (kind === 'saw') { const g = this.gain(this.duck, this.echo, this.rev), b = this.filt('lowpass', 1800 + 2200 * v, .8, g); this.env(g, t, .03, .11 * v, dur); for (const d of [-14, 0, 14]) this.osc('sawtooth', f, t, dur + .1, b, d); return; }
    if (kind === 'vox') { // a sung 'ah' made of two formants, sliding up into the note
      const g = this.gain(this.duck, this.echo, this.rev), T = dur + .15; this.env(g, t, .035, .5 * v, dur); const A = this.filt('bandpass', 780, 5, g), B = this.filt('bandpass', 1250, 7, g), C = this.filt('bandpass', 2700, 9, g); A.frequency.linearRampToValueAtTime(560, t + dur); B.frequency.setValueAtTime(1250, t); B.frequency.linearRampToValueAtTime(1750, t + dur * .8);
      for (const d of [-8, 8]) { const o = this.osc('sawtooth', f * .94, t, T, A, d); o.frequency.exponentialRampToValueAtTime(f, t + .06); o.connect(B); o.connect(C); } this.air(f * 2, t, dur, .05 * v); return; }
    const g = this.gain(this.duck, this.echo, this.rev), l = this.ctx.createGain(); this.env(g, t, .05, .13 * v, dur * 1.1); l.gain.setValueAtTime(0, t); l.gain.linearRampToValueAtTime(f * .012, t + dur * .6); const o = this.osc('sine', f, t, dur + .2, g), p = this.osc('triangle', f, t, dur + .2, this.filt('lowpass', f * 2.2, .5, g)); this.osc('sine', 5.4, t, dur + .2, l); l.connect(o.frequency); l.connect(p.frequency); this.air(f, t, dur * .7, .16 * v);
  }
  air(f, t, dur, v) { const g = this.gain(this.duck, this.rev), b = this.filt('bandpass', f, 12, g); this.env(g, t, .03, v, dur); this.nz(t, dur + .1, b, Math.random()); }
  breath(t, dur, f, v) { const g = this.gain(this.duck, this.rev), b = this.filt('bandpass', f, 3, g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .55); g.gain.linearRampToValueAtTime(0, t + dur); b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f * 2, t + dur * .6); this.nz(t, dur, b, Math.random()); }
  sweep(t) { const g = this.gain(this.master, this.rev), b = this.filt('bandpass', 5200, .9, g); this.env(g, t, .02, .13, 2.2); b.frequency.setValueAtTime(5200, t); b.frequency.exponentialRampToValueAtTime(500, t + 2.2); this.nz(t, 2.3, b); }
  clap(t, v) { this.snares.push(t); const g = this.gain(this.drums, this.rev), b = this.filt('bandpass', 1700, .9, g); for (const d of [0, .011, .023]) { g.gain.setValueAtTime(.62 * v, t + d); g.gain.exponentialRampToValueAtTime(.12 * v, t + d + .009); } g.gain.setValueAtTime(.5 * v, t + .033); g.gain.exponentialRampToValueAtTime(.0001, t + .2); this.nz(t, .22, b, Math.random()); }
  conga(t, v, n) { const f = [290, 215, 340][n], g = this.gain(this.drums, this.rev); this.env(g, t, .002, v, .13); this.osc('sine', f * 1.35, t, .17, g).frequency.exponentialRampToValueAtTime(f, t + .03); }
  pluckBass(f, t, dur, v) { const g = this.gain(this.duck), b = this.filt('lowpass', 900, 3, g); this.env(g, t, .005, v, dur); b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(170, t + dur * .7); this.osc('sawtooth', f, t, dur + .05, b); this.osc('triangle', f, t, dur + .05, b, 4); }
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
  stab(ch, t, dur, v = .045) { const g = this.gain(this.duck, this.rev), b = this.filt('lowpass', 3600, .7, g); this.env(g, t, .006, v, dur); for (const m of ch.slice(1)) for (const d of [-13, 13]) this.osc('sawtooth', hz(m), t, dur + .05, b, d); }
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
