// Paste into the console (or load) to run the game on a fixed clock, with the autopilot at the helm.
window.drive = {
  start() { const { g } = greatLoop; g.manual = true; g.bot = true; document.querySelector('#title').classList.remove('on'); greatLoop.openWater(true); greatLoop.save.taught = true; },
  run(sec) { for (let i = 0; i < sec * 60; i++) greatLoop.step(1 / 60); greatLoop.render(); const { g, ship: boat } = greatLoop; return { mode: g.mode, t: g.c?.t, score: g.c?.score, lvl: g.m.level, flow: +g.flow.toFixed(2), speed: +boat.speed.toFixed(1), eff: +boat.eff.toFixed(2) }; },
  sky(k) { greatLoop.setSky(k, 0); greatLoop.g.m.drop = 0; },
  async challenge(i, sloppy = 0, cap = 200) { const { g } = greatLoop, c = greatLoop.CHALLENGES[i]; g.sloppy = sloppy; greatLoop.startChallenge(c); await new Promise(r => setTimeout(r, 700)); let air = 0, k = 0; for (; k < cap * 60 && g.mode !== 'result'; k++) { greatLoop.step(1 / 60); if (greatLoop.ship.airborne) air++; } const s = c.low && !c.rank ? g.c.t : g.c.score; return { id: c.id, sloppy, t: +g.c.t.toFixed(1), score: +(+s).toFixed(1), air: +(air / 60).toFixed(1), rivals: greatLoop.world.rivals.map(r => r.next + (r.done ? '@' + r.done.toFixed(1) : '')), mode: g.mode }; },
};
// Contact sheets: drive.sheet([[label, setup], ...]) renders one frame per setup into an overlay to look at.
window.drive.sheet = async (shots, cols = 3) => {
  const G = greatLoop, W = innerWidth, H = innerHeight, rows = Math.ceil(shots.length / cols), w = W / cols, h = H / rows, c = document.querySelector('#sheet') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'sheet' })); c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99'; c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'); x.scale(2, 2);
  G.g.manual = true; for (const [i, [label, fn, after]] of shots.entries()) { fn(); for (let k = 0; k < 90; k++) G.step(1 / 60); after?.(); G.render(); const s = G.renderer.domElement, sw = Math.min(s.width, s.height * w / h), sh = sw * h / w, X = i % cols * w, Y = Math.floor(i / cols) * h; x.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, X, Y, w, h); x.font = '12px sans-serif'; x.fillStyle = '#fff'; x.fillText(label, X + 5, Y + 14); }
};
// Park the boat looking at an island from `d` away, with the band in full swing.
window.drive.face = (s, d = 55) => { const G = greatLoop, a = .32, k = (s.r || 45) + d; G.boat.x = s.x - Math.sin(a) * k; G.boat.z = s.z + Math.cos(a) * k; G.boat.h = a; G.g.bot = false; G.boat.speed = 0; };
