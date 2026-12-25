// Paste into the console (or load) to run the game on a fixed clock, with the autopilot at the helm.
window.drive = {
  start() { const { g } = greatLoop; g.manual = true; g.bot = true; document.querySelector('#title').classList.remove('on'); greatLoop.openWater(true); greatLoop.save.taught = true; },
  run(sec) { for (let i = 0; i < sec * 60; i++) greatLoop.step(1 / 60); greatLoop.render(); const { g, ship: boat } = greatLoop; return { mode: g.mode, t: g.c?.t, score: g.c?.score, lvl: g.m.level, flow: +g.flow.toFixed(2), speed: +boat.speed.toFixed(1), eff: +boat.eff.toFixed(2) }; },
  sky(k) { greatLoop.setSky(k, 0); greatLoop.g.m.drop = 0; },
  async challenge(i, sloppy = 0, cap = 200) { const { g } = greatLoop, c = greatLoop.CHALLENGES[i]; g.sloppy = sloppy; greatLoop.startChallenge(c); await new Promise(r => setTimeout(r, 700)); let air = 0, k = 0; for (; k < cap * 60 && g.mode !== 'result'; k++) { greatLoop.step(1 / 60); if (greatLoop.ship.airborne) air++; } const s = c.low && !c.rank ? g.c.t : g.c.score; return { id: c.id, sloppy, t: +g.c.t.toFixed(1), score: +(+s).toFixed(1), air: +(air / 60).toFixed(1), rivals: greatLoop.world.rivals.map(r => r.next + (r.done ? '@' + r.done.toFixed(1) : '')), mode: g.mode }; },
};
// Under the giants: a stand-in player. slop 0 taps dead on the beat; higher taps late and wanders.
window.drive.sub = slop => { const G = greatLoop, d = G.deep; let last = 0; G.g.bot = true; G.g.deepBot = () => {
  const me = [d.x, d.y, d.z], near = [], add = (p, w = 1) => { const x = p.x - me[0], y = p.y - me[1], z = p.z - me[2]; near.push([Math.hypot(x, y, z) * w, x, y, z]); };
  if (d.act === 'queen') { for (let i = 0; i < 48; i += 6) add(d.queen.tube.pts[i]); } else { for (const e of d.eels) if (e.state === 'latched') add(e.tube.pts[10]); for (const e of d.hunters) if (e.state === 'loose') add(e.p, .8); }
  near.sort((a, b) => a[0] - b[0]); const n = near[0]; if (!n) return { steer: .3, lift: 0, held: 1 };
  let want = Math.atan2(n[1], -n[3]), a; if (n[0] < 24) want += 1.7; a = want - d.h; a = Math.atan2(Math.sin(a), Math.cos(a)); const b = G.g.m.beat / 2 + slop * .3 * Math.sin(G.g.time * 3), k = Math.floor(b + .1); if (n[0] < 33 && k !== last && ((b % 1) + 1) % 1 < .3) { last = k; d.pulse(); }
  return { steer: Math.max(-1, Math.min(1, a * 1.8 + slop * Math.sin(G.g.time))), lift: Math.max(-1, Math.min(1, n[2] / 9)), held: 1 }; }; };
// Contact sheets: drive.sheet([[label, setup], ...]) renders one frame per setup into an overlay to look at.
window.drive.sheet = async (shots, cols = 3) => {
  const G = greatLoop, W = innerWidth, H = innerHeight, rows = Math.ceil(shots.length / cols), w = W / cols, h = H / rows, c = document.querySelector('#sheet') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'sheet' })); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99'; c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
  G.g.manual = true; for (const [i, [label, fn, after]] of shots.entries()) { fn(); for (let k = 0; k < 90; k++) G.step(1 / 60); after?.(); G.render(); const s = G.renderer.domElement, sw = Math.min(s.width, s.height * w / h), sh = sw * h / w, X = i % cols * w, Y = Math.floor(i / cols) * h; x.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, X, Y, w, h); x.font = '12px sans-serif'; x.fillStyle = '#fff'; x.fillText(label, X + 5, Y + 14); }
};
// Park the boat looking at an island from `d` away, with the band in full swing.
window.drive.face = (s, d = 55) => { const G = greatLoop, a = .32, k = (s.r || 45) + d; G.boat.x = s.x - Math.sin(a) * k; G.boat.z = s.z + Math.cos(a) * k; G.boat.h = a; G.g.bot = false; G.boat.speed = 0; };
// drive.chapter(0.3): plays the whole submarine chapter and returns when each part happened, with stills.
window.drive.chapter = async (slop = .3, stills = true) => {
  Object.defineProperty(document, 'hidden', { get: () => false, configurable: true }); const G = greatLoop, d = G.deep; G.g.manual = true; const run = n => { for (let i = 0; i < n * 60; i++) G.step(1 / 60); };
  if (G.g.mode === 'title') document.querySelector('#play').onclick(); G.g.music.started = false; G.giantsNight(); // off the audio clock, so it can run faster than life
  await new Promise(r => setTimeout(r, 1700)); run(1); G.goBelow(); run(1.8);
  const S = document.querySelector('#sheet') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'sheet' })); S.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99;image-rendering:pixelated'; S.width = 1125; S.height = 2436; const x = S.getContext('2d'); let n = 0; const snap = l => { if (!stills || n > 8) return; G.render(); const c = G.renderer.domElement; x.drawImage(c, n % 3 * 375, Math.floor(n / 3) * 812, 375, 812); x.fillStyle = '#fff'; x.font = '24px sans-serif'; x.fillText(l, n % 3 * 375 + 8, Math.floor(n / 3) * 812 + 26); n++; };
  drive.sub(slop); const log = []; let act = '', freed = 0, hull = d.hull, hurt = 0, dead = 0; const at = (a, t) => d.act === a && Math.abs(d.at - t) < .0085;
  for (let i = 0; i < 60 * 420 && !(d.act === 'waltz' && d.at > 17); i++) { G.step(1 / 60); if (d.hull < hull) { hurt += hull - d.hull; if (!d.hull) dead++; } hull = d.hull; if (d.act !== act || d.freed !== freed) { act = d.act; freed = d.freed; log.push([act, freed, +d.t.toFixed(1), 'hurt', hurt, 'dead', dead, 'old', d.queen.hp].join(' ')); }
    if (at('sink', 7.5) || at('fight', 1) || at('fight', 9) || at('rise', 4.6) || at('queen', 1) || at('queen', 9.6) || at('hush', 2.5) || at('waltz', 5) || at('waltz', 15)) snap(d.act + ' ' + d.at.toFixed(0)); }
  return log;
};
