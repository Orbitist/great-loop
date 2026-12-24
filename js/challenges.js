// Six challenges. `score` is what the stars are judged on; `low` means smaller is better.
import { rng } from './world.js';
import { wrap, clamp } from './boat.js';
const { sin, cos, PI, hypot, min, max, floor } = Math;
export const D = PI / 180;
export const at = (x, z, h, f, r = 0) => [x + sin(h) * f + cos(h) * r, z - cos(h) * f + sin(h) * r];
export const clock = s => `${floor(s / 60)}:${String(floor(s % 60)).padStart(2, '0')}.${floor(s * 10 % 10)}`;

// A run of gates: missing one costs three seconds rather than the race.
function gatesUpdate(g, c) {
  const q = g.world.gates.find(x => !x.done); if (!q) return true;
  const x = g.boat.x - q.x, z = g.boat.z - q.z, al = x * sin(q.h) - z * cos(q.h), la = Math.abs(x * cos(q.h) + z * sin(q.h));
  if (q.prev !== null && q.prev < 0 && al >= 0) { if (la < 10.6) { q.done = true; q.flash = 1; g.music.chime(); g.addFlow(.07); g.world.splash(0, 0, 14, 6); } else if (la < 45 && !c.strict) { q.done = true; c.t += 3; g.toast('Missed one, +3 s'); g.music.chime(false); } }
  q.prev = q.done ? null : al; g.target = q.done ? null : q; return !g.world.gates.some(k => !k.done);
}
const gateHud = (g, c) => [clock(c.t), `Gate ${min(g.world.gates.length, g.world.gates.filter(q => q.done).length + 1)} of ${g.world.gates.length}`];

export const CHALLENGES = [
  { id: 'lanterns', realm: 'home', realms: ['home', 'lantern'], song: 'golden', name: 'Lantern Run', palette: 'golden', blurb: 'Thread every lantern arch as the sun goes down.', goal: 'Fastest time', stars: [70, 54, 42], low: true, fmt: clock, wind: 95 * D, h: .32, sea: .85,
    setup(g) { const h = this.h; let p = [0, 0], a = h; const path = [p]; for (let i = 0; i < 9; i++) { a = h + sin(i * 1.15) * .48; p = at(p[0], p[1], a, i ? 66 : 80); path.push(p); g.world.addGate(p[0], p[1], a); } return path; },
    update: gatesUpdate, hud: gateHud },
  { id: 'upwind', realm: 'petal', realms: ['petal', 'cloud'], song: 'petals', name: 'Against the Wind', palette: 'blossom', blurb: 'The arches lie straight into the wind. Zigzag your way up to them.', goal: 'Fastest time', stars: [105, 78, 60], low: true, fmt: clock, wind: 180 * D, h: .32, off: .85, sea: .75, strict: true,
    setup(g) { const h = this.h, path = [[0, 0]]; for (const [f, r] of [[120, 26], [235, -26], [350, 8]]) { const p = at(0, 0, h, f, r); path.push(p); g.world.addGate(p[0], p[1], h); } return path; },
    update: gatesUpdate, hud: gateHud },
  { id: 'lights', realm: 'coral', realms: ['coral', 'glow'], song: 'coral', name: 'Song of Lights', palette: 'lagoon', blurb: 'Each light is a note. Gather the whole melody.', goal: 'Lights gathered', stars: [35, 50, 62], fmt: s => `${s} of 70`, wind: 100 * D, h: .1, sea: .9,
    setup(g) { const path = [[0, 0]]; for (let i = 0; i < 70; i++) { const f = 60 + i * 9.5, p = at(0, 0, this.h, f, sin(i * .155) * 26 + sin(i * .41) * 6); g.world.addLight(p[0], p[1]); if (i % 6 === 0) path.push(p); } this.end = 60 + 70 * 9.5; return path; },
    update(g, c) { c.score = 70 - g.world.lights.length; const f = g.boat.x * sin(this.h) - g.boat.z * cos(this.h); let best = null, bd = 1e9; for (const L of g.world.lights) { const d = hypot(L.x - g.boat.x, L.z - g.boat.z), lf = L.x * sin(this.h) - L.z * cos(this.h); if (lf > f && d < bd) { bd = d; best = L; } } g.target = best; return f > this.end || c.t > 110 || !g.world.lights.length; },
    hud: (g, c) => [`${c.score || 0}`, 'of 70 lights'] },
  { id: 'whale', realm: 'frost', realms: ['frost', 'coral'], song: 'moon', name: 'Whale Song', palette: 'moon', blurb: 'Stay inside the singing ring while the whale wanders.', goal: 'Seconds in the ring', stars: [25, 38, 48], fmt: s => `${floor(s)} s`, wind: 100 * D, h: .32, sea: .8,
    setup(g) { const w = g.world.whale; const p = at(0, 0, this.h, 26); w.x = p[0]; w.z = p[1]; w.h = this.h; w.on = true; w.r = 24; const path = []; for (let i = 0; i < 12; i++) path.push(at(0, 0, this.h, i * 50)); return path; },
    update(g, c, dt) { const w = g.world.whale, t = c.t; w.h = this.h + sin(t * .19) * .62 + sin(t * .43 + 1) * .22; const v = 7.2 + sin(t * .27) * 2; w.x += sin(w.h) * v * dt; w.z -= cos(w.h) * v * dt; const d = hypot(w.x - g.boat.x, w.z - g.boat.z); w.near = d < w.r; if (w.near) { c.score += dt; g.addFlow(dt * .012); if (floor(c.score / 2) !== c.note) { c.note = floor(c.score / 2); g.music.light(); } } if (d < 5.5) { const k = (5.5 - d) * 2; g.push = { x: (g.boat.x - w.x) / d * k, z: (g.boat.z - w.z) / d * k }; } g.target = w; return t > 60; },
    hud: (g, c) => [`${floor(c.score)}`, `seconds in the ring · ${max(0, 60 - floor(c.t))} left`] },
  { id: 'regatta', realm: 'lantern', realms: ['lantern', 'petal'], song: 'violet', name: 'Violet Regatta', palette: 'violet', blurb: 'Three rivals, six arches, and one stretch into the wind.', goal: 'Finish first', rank: true, stars: [3, 2, 1], low: true, fmt: s => ['1st', '2nd', '3rd', '4th'][s - 1] || '4th', wind: 90 * D, h: .32, sea: 1, strict: true,
    setup(g) { const h = this.h, up = h + this.wind + PI, L = [[h, 110], [h + .35, 90], [up, 120], [h, 80], [h - .3, 100], [h, 100]]; let p = [0, 0]; const path = [p]; for (const [a, d] of L) { const m = at(p[0], p[1], a, d / 2); p = at(p[0], p[1], a, d); path.push(m, p); g.world.addGate(p[0], p[1], a); }
      [['#ff6b8b', '#ffd0dc', .95], ['#3fd0c9', '#c8fff6', .88], ['#ffc24a', '#fff0c4', .80]].forEach(([a, b, s], i) => { const q = at(0, 0, h, -2, [-9, 9, 18][i]); const r = g.world.addRival(q[0], q[1], h, [a, b], s); r.off = [-4, 0, 4][i]; }); return path; },
    update(g, c, dt) { const W = g.world, n = W.gates.filter(q => q.done).length; const prog = (k, x, z) => { const q = W.gates[k]; return k * 1000 - (q ? hypot(q.x - x, q.z - z) : 0); }; const me = prog(n, g.boat.x, g.boat.z); W.stepRivals(dt, g.wind, W.gates, c.t, clamp(1 + (me - max(...W.rivals.map(r => prog(r.next, r.x, r.z)))) * .0009, .88, 1.1)); c.score = 1 + W.rivals.filter(r => r.done || prog(r.next, r.x, r.z) > me).length; return gatesUpdate(g, c); },
    hud: (g, c) => [['1st', '2nd', '3rd', '4th'][(c.score || 4) - 1], gateHud(g, c)[1]] },
  { id: 'flight', realm: 'giants', realms: ['giants', 'dunes'], song: 'giants', name: 'Take Flight', palette: 'ember', blurb: 'Big swell. Charge the drop, hit the crests and stay in the air.', goal: 'Seconds in the air', stars: [6, 13, 22], fmt: s => `${s.toFixed(1)} s`, wind: 25 * D, h: .32, sea: 1.6, charge: 1.5,
    setup(g) { const path = []; for (let i = 0; i < 26; i++) path.push(at(0, 0, this.h, i * 60)); return path; },
    update(g, c, dt) { if (g.boat.airborne) c.score += dt; g.target = null; return c.t > 75; },
    hud: (g, c) => [`${c.score.toFixed(1)} s`, `in the air · ${max(0, 75 - floor(c.t))} left`] },
];
export const starsFor = (c, s) => c.stars.filter(x => c.low ? s <= x : s >= x).length;
