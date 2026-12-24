// Paste into the console (or load) to run the game on a fixed clock, with the autopilot at the helm.
window.drive = {
  start() { const { g } = greatLoop; g.manual = true; g.bot = true; document.querySelector('#title').classList.remove('on'); greatLoop.openWater(true); greatLoop.save.taught = true; },
  run(sec) { for (let i = 0; i < sec * 60; i++) greatLoop.step(1 / 60); greatLoop.render(); const { g, boat } = greatLoop; return { mode: g.mode, t: g.c?.t, score: g.c?.score, lvl: g.m.level, flow: +g.flow.toFixed(2), speed: +boat.speed.toFixed(1), eff: +boat.eff.toFixed(2) }; },
  sky(k) { greatLoop.setSky(k, 0); greatLoop.g.m.drop = 0; },
  async challenge(i, sloppy = 0, cap = 200) { const { g } = greatLoop, c = greatLoop.CHALLENGES[i]; g.sloppy = sloppy; greatLoop.startChallenge(c); await new Promise(r => setTimeout(r, 700)); let air = 0, k = 0; for (; k < cap * 60 && g.mode !== 'result'; k++) { greatLoop.step(1 / 60); if (greatLoop.boat.airborne) air++; } const s = c.low && c.id !== 'regatta' ? g.c.t : g.c.score; return { id: c.id, sloppy, t: +g.c.t.toFixed(1), score: +(+s).toFixed(1), air: +(air / 60).toFixed(1), rivals: greatLoop.world.rivals.map(r => r.next + (r.done ? '@' + r.done.toFixed(1) : '')), mode: g.mode }; },
};
