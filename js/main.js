import * as THREE from '../vendor/three.module.min.js';
import { U, PALETTES, CYCLE, setPalette, updatePalette, paletteName, SUN_AZ } from './palettes.js';
import { updateWaves, height, sea } from './waves.js';
import { makeSky, makeWater } from './scenery.js';
import { Boat, SAILS, BAND, clamp, wrap, bestTrim, NO_GO } from './boat.js';
import { World, loopDelta } from './world.js';
import { Music, SONGS, wobAt } from './music.js';
import { CHALLENGES, starsFor } from './challenges.js';

const { sin, cos, abs, min, max, PI, hypot } = Math, $ = s => document.querySelector(s);
THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .3, 2400);
scene.add(makeSky(), makeWater());
const boat = new Boat(scene), world = new World(scene);

// ---------- saved progress ----------
let save = { best: {}, sail: 0, taught: false, muted: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem('great-loop') || '{}') }; } catch { /* private mode */ }
const store = () => { try { localStorage.setItem('great-loop', JSON.stringify(save)); } catch { /* fine */ } };
const starsOf = c => c.id in save.best ? starsFor(c, save.best[c.id]) : 0;
const totalStars = () => CHALLENGES.reduce((n, c) => n + starsOf(c), 0);

// ---------- game state ----------
const g = {
  boat, world, music: new Music(null), wind: { to: 95 * PI / 180, speed: 13 }, m: { beat: 0, pulse: 0, snare: 0, wob: 0, groove: 0, drop: 0 },
  mode: 'title', free: true, playing: false, flow: 0, time: 0, target: null, push: null, c: null, ch: null,
  addFlow(x) { if (g.m.level < 2 && !g.music.pendingDrop) g.flow = clamp(g.flow + x); },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(g.tt); g.tt = setTimeout(() => e.classList.remove('on'), 1700); },
  onLight() { g.music.light(); g.addFlow(.018); navigator.vibrate?.(8); },
};
let clockBeat = 0, windBase = g.wind.to;
CHALLENGES.forEach((c, i) => { // beacons sit in a loose ring you meet as you explore
  const a = SUN_AZ + [0, 1.15, -1.0, 2.3, -2.2, 3.2][i], r = [150, 300, 330, 420, 460, 520][i]; let x = sin(a) * r, z = -cos(a) * r;
  for (let k = 0; k < 30; k++) for (const s of world.islands) { const dx = loopDelta(x - s.x), dz = loopDelta(z - s.z), d = hypot(dx, dz), R = (s.r || 45) + 26; if (d < R) { x += dx / d * (R - d + 1); z += dz / d * (R - d + 1); } }
  world.addBeacon(c, x, z);
});
const paintBeacons = () => { for (const b of world.beacons) b.beam.material.uniforms.c.value.set(starsOf(b.def) ? '#ffc94d' : '#ffffff'); };

const big = t => { const e = $('#big'); e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
const show = id => { for (const s of document.querySelectorAll('section')) s.classList.toggle('on', s.id === id); $('#hud').classList.toggle('on', !id); };
const fade = fn => { $('#fade').classList.add('on'); setTimeout(() => { fn(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 460); };
function resetBoat(x, z, h) { Object.assign(boat, { x, z, h, speed: 6, yaw: 0, steer: 0, airborne: false, vy: 0, ls: undefined, sv: 0 }); boat.trim = clamp(bestTrim(wrap(h - g.wind.to - PI)) + (Math.random() < .5 ? .2 : -.2)); world.wakePts.length = 0; camYaw = h; }

function openWater(quiet) {
  world.clearCourse(); world.goHome(); g.free = true; g.ch = g.c = null; g.target = null; sea.target = .8; g.wind.speed = 13; $('#score').classList.remove('on');
  windBase = g.wind.to = 95 * PI / 180; if (!quiet) resetBoat(g.home?.x || 0, g.home?.z || 0, g.home?.h ?? SUN_AZ); g.mode = 'free'; g.playing = true; paintBeacons(); show(null); hud();
}
function startChallenge(c) {
  if (g.free) g.home = { x: boat.x, z: boat.z, h: wrap(boat.h + PI) };
  g.mode = 'wait'; g.playing = false; show(null); $('#prompt').classList.remove('on');
  fade(() => {
    world.clearCourse(); g.free = false; g.ch = c; g.c = { t: 0, score: 0 }; g.target = null; g.flow = c.charge ? .6 : .25; g.music.cancelDrop();
    setPalette(c.palette, 0); g.music.setSong(PALETTES[c.palette].song); sea.target = c.sea; g.wind.speed = 14.5; windBase = g.wind.to = c.h + c.wind;
    resetBoat(0, 0, c.h + (c.off || 0)); const path = c.setup(g); world.arrange(path, c.id.length * 31 + 5);
    g.mode = 'count'; g.playing = true; g.count = Math.ceil(clockBeat) + 6; g.said = 9; g.toast(c.name); $('#score').classList.add('on'); coach(c.id === 'upwind' ? 'You can’t sail into the pale fan. Aim just beside it, then swing across.' : c.id === 'flight' ? 'Tap Drop when it’s full, then ride straight at the swell.' : '', 6);
  });
}
function finish() {
  const c = g.ch, s = c.low && c.id !== 'regatta' ? g.c.t : g.c.score, n = starsFor(c, s), old = save.best[c.id], best = old === undefined || (c.low ? s < old : s > old);
  if (best) save.best[c.id] = s; store(); g.mode = 'result'; g.playing = false; g.music.chime(); $('#score').classList.remove('on');
  const R = $('#result'), star = $('#stars svg').innerHTML; R.querySelector('h2').textContent = n === 3 ? 'Beautifully sailed' : n ? c.name : 'Not this time'; R.querySelector('.card>b').textContent = c.fmt(s);
  R.querySelector('.row').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'won' : ''}" style="animation-delay:${.35 + i * .22}s">${star}</svg>`).join('');
  R.querySelector('p').textContent = n < 3 ? `${best && old !== undefined ? 'New best. ' : ''}${'One Two Three'.split(' ')[n]} star${n ? 's' : ''} at ${c.fmt(c.stars[n])}${c.low ? ' or better' : ''}` : best && old !== undefined ? 'New best' : 'All three stars';
  setTimeout(() => { if (g.mode === 'result') { show('result'); hud(); } }, 900);
}
// ---------- menus ----------
function hud() { $('#stars b').textContent = totalStars(); }
function openMenu() {
  if (!['free', 'race', 'count'].includes(g.mode)) return; g.back = g.mode; g.mode = 'menu'; g.playing = false; show('menu');
  $('#list').innerHTML = CHALLENGES.map((c, i) => { const p = PALETTES[c.palette], n = starsOf(c); return `<button data-i="${i}" style="background:linear-gradient(#2a225650,#2a225650),linear-gradient(100deg,${p.ridge},${p.mid})"><b>${c.name}</b><em class="st" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></em><span>${c.blurb}${c.id in save.best ? ` Best: ${c.fmt(save.best[c.id])}` : ''}</span></button>`; }).join('');
  const T = totalStars(); $('#sails').innerHTML = SAILS.map((s, i) => `<button data-i="${i}" class="${i === save.sail ? 'sel' : ''}" ${T < s.stars ? 'disabled' : ''} style="background:linear-gradient(${s.a} 0 30%,${s.b} 30% 48%,${s.main} 48%)">${T < s.stars ? `${s.stars} stars` : s.name}</button>`).join('');
  $('#skies').innerHTML = CYCLE.map(k => { const p = PALETTES[k]; return `<button data-k="${k}" class="${paletteName() === k ? 'sel' : ''}" style="background:linear-gradient(${p.top},${p.mid} 60%,${p.low})">${p.name}</button>`; }).join('');
  $('#resume').textContent = g.ch ? `Back to ${g.ch.name}` : 'Keep sailing'; $('#skies').previousElementSibling.style.display = $('#skies').style.display = g.free ? '' : 'none';
}
const closeMenu = () => { g.mode = g.back; g.playing = true; show(null); };
$('#pause').onclick = openMenu; $('#resume').onclick = closeMenu;
$('#list').onclick = e => { const b = e.target.closest('button'); if (b) startChallenge(CHALLENGES[b.dataset.i]); };
$('#sails').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { save.sail = +b.dataset.i; store(); boat.setSail(SAILS[save.sail]); for (const x of $('#sails').children) x.classList.toggle('sel', x === b); } };
$('#skies').onclick = e => { const b = e.target.closest('button'); if (b) { setSky(b.dataset.k, 3); closeMenu(); } };
$('#sound').onclick = () => { save.muted = !save.muted; store(); g.music.setMuted(save.muted); soundLabel(); }; const soundLabel = () => { $('#sound').textContent = save.muted ? 'Sound off' : 'Sound on'; }; soundLabel();
$('#go').onclick = () => { if (g.near) startChallenge(g.near.def); };
$('#again').onclick = () => startChallenge(g.ch);
$('#next').onclick = () => startChallenge(CHALLENGES[(CHALLENGES.indexOf(g.ch) + 1) % CHALLENGES.length]);
$('#leave').onclick = () => { show(null); fade(() => openWater()); };
let skyT = 0; const setSky = (k, s) => { setPalette(k, s); g.music.setSong(PALETTES[k].song); skyT = 0; };

$('#play').onclick = () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
  if (!g.music.ctx) try { const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), song = g.music.song; g.music = new Music(ctx); g.music.song = song; g.music.setMuted(save.muted); ctx.resume(); g.music.start(); } catch (e) { console.warn('No audio here', e); }
  openWater(true); boat.speed = max(boat.speed, 5); if (!save.taught) lesson = 0; setTimeout(hud, 0);
};
const wake = () => { const c = g.music.ctx; if (c && c.state !== 'running' && !document.hidden) c.resume().catch(() => {}); };
addEventListener('pointerdown', wake); addEventListener('touchend', wake);
document.addEventListener('visibilitychange', () => { const c = g.music.ctx; if (document.hidden) { c?.suspend(); if (g.mode === 'race') openMenu(); } else wake(); });

// ---------- first sail ----------
let lesson = -1, lt = 0, coachUntil = 0;
const coach = (t, secs = 1e9) => { const e = $('#coach'); if (t) e.textContent = t; e.classList.toggle('on', !!t); coachUntil = t ? g.time + secs : 0; };
const LESSONS = [
  { say: 'Slide your thumb left and right to steer', ok: () => abs(boat.steer) > .4, need: 1.2 },
  { say: 'Pull down to haul the sail in, push up to let it out', ok: () => abs(input.pulled) > .16, need: .1 },
  { say: 'Keep the white bead in the gold and the sail lights up', ok: () => boat.eff > .85, need: 3.5 },
  { say: 'Good trim charges the drop', ok: () => g.flow > .5, need: .1, start: () => { g.flow = max(g.flow, .3); } },
  { say: 'Sail into the pillar of light when you want a challenge', ok: () => true, need: 6 },
];
function teach(dt) {
  if (lesson < 0) return; const L = LESSONS[lesson]; if (!L.on) { L.on = true; lt = 0; input.pulled = 0; L.start?.(); coach(L.say); }
  if (L.ok()) lt += dt; if (lt > L.need) { L.on = false; g.music.chime(); if (++lesson >= LESSONS.length) { lesson = -1; save.taught = true; store(); coach(''); } }
}

// ---------- one thumb: sideways is the tiller, up and down is the rope ----------
const input = { id: null, x0: 0, y0: 0, x: 0, y: 0, t: 0, moved: 0, pulled: 0, keys: {} }, RANGE = 200, stick = $('#stick'), nub = $('#stick i');
const pull = dy => { const d = clamp(boat.trim + dy / RANGE) - boat.trim; boat.trim += d; input.pulled += d; };
const view = $('#view');
view.addEventListener('pointerdown', e => { if (!g.playing) return; if (input.id !== null) { fire(); return; } Object.assign(input, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }); view.setPointerCapture?.(e.pointerId); stick.style.opacity = 1; draw(); });
view.addEventListener('pointermove', e => { if (e.pointerId !== input.id) return; const dx = e.clientX - input.x, dy = e.clientY - input.y; input.x = e.clientX; input.y = e.clientY; input.moved += hypot(dx, dy); if (abs(dy) > abs(dx) * .6) pull(dy); const o = input.x - input.x0; if (abs(o) > 78) input.x0 = input.x - Math.sign(o) * 78; draw(); });
const lift = e => { if (e.pointerId !== input.id) return; input.id = null; stick.style.opacity = 0; if (performance.now() - input.t < 220 && input.moved < 12 && g.flow >= 1) fire(); };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
const draw = () => { stick.style.transform = `translate(${input.x0}px,${input.y}px)`; nub.style.transform = `translate(${input.x - input.x0}px,0)`; };
addEventListener('keydown', e => { input.keys[e.key] = 1; if (e.key === ' ' && g.playing) { e.preventDefault(); fire(); } if (e.key === 'Escape') g.mode === 'menu' ? closeMenu() : openMenu(); }); addEventListener('keyup', e => { input.keys[e.key] = 0; });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('.sheet')) e.preventDefault(); }, { passive: false });
$('#drop').addEventListener('pointerdown', e => { e.stopPropagation(); fire(); });
let silent = null; // when there is no audio, the drop still runs on the same bar clock
function fire() { if (!g.playing || g.flow < 1) return; const ok = g.music.started && running() ? g.music.drop() : !silent && (silent = { at: Math.ceil(clockBeat / 4) * 4 }, true); if (ok) { g.toast('Here it comes'); if (lesson === 3) lt = 9; } }
const running = () => g.music.ctx?.state === 'running';
function readInput(dt) {
  const k = input.keys; let s = 0; if (input.id !== null) { const q = clamp((input.x - input.x0) / 66, -1, 1); s = Math.sign(q) * max(0, abs(q) - .07) ** 1.25 * 1.1; }
  if (k.ArrowLeft || k.a) s -= 1; if (k.ArrowRight || k.d) s += 1; if (k.ArrowDown || k.s) pull(dt * 130); if (k.ArrowUp || k.w) pull(-dt * 130); boat.steer = clamp(s, -1, 1);
}
// Sails itself: used behind the title and by the tuning test.
function autopilot() {
  const up = g.wind.to + PI; let want = SUN_AZ + sin(g.time * .1) * .3;
  if (g.target) { const x = g.target.x - boat.x, z = g.target.z - boat.z, to = Math.atan2(x, -z), a = wrap(to - up); want = to; g.tack ??= 1; if (abs(a) < .84) { if (abs(a) > .52) g.tack = Math.sign(a); want = up + g.tack * .84; } } else if (g.ch) want = g.ch.h;
  else for (const s of world.islands) { const x = loopDelta(s.x - boat.x), z = loopDelta(s.z - boat.z), d = hypot(x, z), a = wrap(Math.atan2(x, -z) - want); if (d < 260 && abs(a) < Math.atan(((s.r || 45) + 34) / d)) want -= (Math.sign(a) || 1) * (Math.atan(((s.r || 45) + 40) / d) - abs(a)); }
  boat.steer = clamp(wrap(want - boat.h) * 2.2, -1, 1); boat.trim += clamp(bestTrim(boat.angle) + (g.sloppy || 0) * sin(g.time * .7) - boat.trim, -.02, .02); if (g.flow >= 1) fire();
}

// ---------- frame ----------
let camYaw = SUN_AZ, last = performance.now(), smooth = null, shake = 0, fov = 60, slow = 0, dpr = min(devicePixelRatio || 1, 2);
const camP = new THREE.Vector3(0, 6, 14), look = new THREE.Vector3(), tmp = new THREE.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; world.px.value = h * dpr * .9; } addEventListener('resize', resize); resize();
function readMusic(dt) {
  const M = g.music; let r;
  if (M.started && running()) { M.tick(); const now = M.ctx.currentTime - (M.ctx.outputLatency || M.ctx.baseLatency || 0); smooth = smooth === null || abs(now - smooth) > .12 ? now : smooth + dt + (now - smooth - dt) * .08; r = M.at(smooth); }
  else { smooth = null; const song = SONGS[M.song], b = clockBeat + dt * song.bpm / 60, level = silent ? (b < silent.at ? 0 : b < silent.at + 4 ? 2 : 3) : (g.playing && g.flow > .3 ? 1 : 0); if (silent && b > silent.at + 36) silent = null; r = { beat: b, song: M.song, level, pulse: Math.exp(-(b % (level ? 1 : 2)) * 3) * (level ? 1 : .5), snare: 0, wob: wobAt(M.song, b) }; }
  let dB = r.beat - clockBeat; if (dB < 0 || dB > 2) dB = dt * 2; clockBeat = r.beat;
  const m = g.m; m.wasLevel = m.level; Object.assign(m, r); const k = 1 - Math.exp(-dt * 3); m.groove += ((r.level === 1 ? .7 : r.level >= 2 ? 1 : .25) - m.groove) * k; m.drop += ((r.level === 3 ? 1 : 0) - m.drop) * (1 - Math.exp(-dt * (r.level === 3 ? 9 : 1.6))); return dB;
}
export function step(dt) {
  g.time += dt; const dB = readMusic(dt), m = g.m, paused = g.mode === 'menu';
  const D = paused ? dt * .0 : dt; g.push = g.nudge || null; g.nudge = null;
  g.music.want = g.ch && g.mode !== 'result' ? 1 : g.playing && g.flow > .3 ? 1 : 0;
  if (g.playing) { g.bot ? autopilot() : readInput(dt); } else if (!paused) autopilot();
  // wind wanders a little in open water, and holds still for races
  if (g.free) { g.wind.to = wrap(windBase + sin(g.time * .021) * .55); g.wind.speed = 13 + sin(g.time * .13) * 1.5; if (g.mode === 'free' && (skyT += dt) > 105) setSky(CYCLE[(CYCLE.indexOf(paletteName()) + 1) % CYCLE.length], 14); }
  const o = { wind: g.wind, m, rush: m.level === 3, flow: g.flow, time: g.time, push: g.push }, x0 = boat.x, z0 = boat.z;
  if (g.mode === 'count') { const s = boat.speed; boat.step(D, o); boat.x = x0; boat.z = z0; boat.speed = min(s, 6); boat.vx = boat.vz = 0; } else if (!paused) boat.step(D, o);
  updateWaves(D, dB, boat.x - x0, boat.z - z0, g.ch ? g.ch.h + PI * (g.ch.id === 'flight' ? .95 : .8) : windBase, m);
  const air = paused ? 0 : boat.float(D, o); if (air > .35) { world.splash(0, 0, 26, 5 + min(5, air * 3)); g.music.splash(min(1, .3 + air * .4)); shake = min(.5, air * .3); g.addFlow(air * .02); if (air > 1.1 && g.playing) g.toast(`${air.toFixed(1)} s of air`); navigator.vibrate?.(20); }
  if (g.playing && g.mode !== 'count') { if (m.level < 2 && !g.music.pendingDrop && !silent) g.flow = clamp(g.flow + dt * (boat.eff > .8 ? .034 : boat.eff > .5 ? .010 : -.012) * (g.ch?.charge || 1)); else if (m.level === 3) g.flow = max(0, g.flow - dt / 13); }
  if (m.level === 3 && m.wasLevel !== 3) { shake = .55; big('Drop'); boat.speed += 6; navigator.vibrate?.([30, 40, 60]); }
  U.uOrg.value.set(boat.x, boat.z); U.uBeat.value = m.beat; U.uTime.value = g.time; U.uPulse.value = m.pulse; U.uSnare.value = m.snare; U.uDrop.value = m.drop; U.uGroove.value = m.groove; U.uWob.value = m.wob; updatePalette(dt);
  camera(dt); const hit = world.update(max(D, 1e-4), g); if (hit && !paused) { boat.x += hit.x * min(hit.k, 14 * dt); boat.z += hit.z * min(hit.k, 14 * dt); boat.speed = max(3, boat.speed * (1 - dt * 1.6)); const away = Math.atan2(hit.x, -hit.z); boat.h = wrap(boat.h + clamp(wrap(away - boat.h), -1, 1) * dt * 1.3); }
  g.music.wind(boat.speed); if (!paused) rules(dt); overlay();
}
function rules(dt) {
  if (coachUntil && g.time > coachUntil) coach('');
  if (g.mode === 'free') {
    teach(dt); g.near = world.beacons.find(b => b.d < 20); $('#prompt').classList.toggle('on', !!g.near); if (g.near) { $('#prompt h3').textContent = g.near.def.name; $('#prompt p').textContent = g.near.def.blurb; }
    const b = [...world.beacons].sort((a, c) => (starsOf(a.def) > 0) - (starsOf(c.def) > 0) || a.d - c.d)[0]; g.target = { x: boat.x + (b.rx || 0), z: boat.z + (b.rz || 0) }; if (g.bot && !g.roam) g.target = null;
    if ((world.trailT -= dt) < 0 && lesson < 0) { world.trailT = 9; const up = g.wind.to + PI; let a = wrap(boat.h + (Math.random() - .5) * .7); const q = wrap(a - up); if (abs(q) < .95) a = up + (Math.sign(q) || 1) * .95; const c = (Math.random() - .5) * .16; let x = boat.x + sin(boat.h) * 45, z = boat.z - cos(boat.h) * 45; for (let i = 0; i < 11; i++) { x += sin(a) * 9; z -= cos(a) * 9; a += c; if (!world.islands.some(s => hypot(loopDelta(s.x - x), loopDelta(s.z - z)) < (s.r || 34) + 6)) world.addLight(x, z); } }
  } else if (g.mode === 'count') {
    const n = Math.ceil(g.count - clockBeat); if (n !== g.said && n <= 3) { g.said = n; if (n > 0) { big(n); g.music.light(); } else { big('Sail!'); g.mode = 'race'; g.music.chime(); } } if (n > 12) g.count = Math.ceil(clockBeat) + 4;
    const [a, b] = g.ch.hud(g, g.c); $('#score b').textContent = a; $('#score span').textContent = b; g.target = world.gates[0] || world.lights[0] || (world.whale.on ? world.whale : null);
  } else if (g.mode === 'race') {
    g.c.t += dt; g.push = null; const done = g.ch.update(g, g.c, dt); g.nudge = g.push; const [a, b] = g.ch.hud(g, g.c); $('#score b').textContent = a; $('#score span').textContent = b; if (done) finish();
  }
}
function camera(dt) {
  const title = g.mode === 'title', res = g.mode === 'result', port = cam.aspect < 1, m = g.m;
  camYaw += wrap(boat.h + boat.yaw * .25 - camYaw) * (1 - Math.exp(-dt * 1.9));
  const yaw = title ? SUN_AZ + sin(g.time * .06) * .28 : res ? (camYaw += dt * .25) : camYaw, dist = (port ? 15.5 : 13) + m.drop * 3 + (title ? 3 : 0), up = (port ? 6.4 : 5) + m.drop * .8;
  const y = boat.y * .55; tmp.set(-sin(yaw) * dist, max(y + up, height(-sin(yaw) * dist, cos(yaw) * dist) + 2), cos(yaw) * dist);
  camP.x = tmp.x; camP.z = tmp.z; camP.y += (tmp.y - camP.y) * (1 - Math.exp(-dt * 3.5)); shake = max(0, shake - dt * .9); const sx = sin(g.time * 47) * shake * .25, sy = cos(g.time * 39) * shake * .25;
  cam.position.set(camP.x + sx, camP.y + sy, camP.z); look.set(sin(yaw) * 9, y + (port ? (title ? 4.6 : 3.7) : 3.4), -cos(yaw) * 9); cam.lookAt(look); cam.rotateZ(-boat.yaw * .035);
  fov += ((port ? 66 : 50) + m.drop * 9 + clamp((boat.speed - 10) / 14) * 5 - m.pulse * m.drop * 1.6 - fov) * (1 - Math.exp(-dt * 5)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position);
}
const rope = $('#rope'), band = $('#rope u'), knob = $('#rope s'), charge = $('#charge'), dropB = $('#drop'), mark = $('#marker'), v3 = new THREE.Vector3(); let accent = '';
function overlay() {
  const a = '#' + U.c_accent.value.getHexString(); if (a !== accent) document.documentElement.style.setProperty('--accent', accent = a);
  const best = bestTrim(boat.angle), lo = clamp(best - BAND * .75), hi = clamp(best + BAND * .75), dead = abs(boat.angle) < NO_GO * .85; band.style.top = lo * 100 + '%'; band.style.height = (dead ? 0 : (hi - lo) * 100) + '%'; knob.style.top = boat.trim * 100 + '%'; rope.classList.toggle('good', boat.eff > .8);
  charge.style.strokeDasharray = `${g.flow * 100} 100`; charge.style.opacity = g.flow > .02 ? 1 : 0; dropB.classList.toggle('full', g.flow >= 1 && g.m.level < 2);
  if (g.target && g.playing) { const x = g.target.x - boat.x, z = g.target.z - boat.z, d = hypot(x, z); v3.set(x, 7, z).project(cam); const behind = v3.z > 1, W = innerWidth, H = innerHeight; let sx = (v3.x * .5 + .5) * W, sy = (-v3.y * .5 + .5) * H; if (behind) { sx = W - sx; sy = H; } const off = behind || sx < 30 || sx > W - 30, cx = clamp(sx, 40, W - 74), cy = clamp(sy, H * .2, H * .62); const ang = off ? (sx < W / 2 ? -90 : 90) : 180; mark.style.opacity = off || (g.free && d > 60) ? 1 : 0; mark.style.transform = `translate(${cx}px,${off ? H * .42 : max(H * .16, cy - 46)}px)`; mark.firstChild.style.transform = `rotate(${ang}deg)`; mark.lastChild.textContent = `${Math.round(d)} m`; } else mark.style.opacity = 0;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (g.manual) return; step(clamp(raw, .001, .05)); renderer.render(scene, cam);
  // drop resolution before dropping frames
  if (raw < .2) { slow = slow * .97 + (raw > .0215 ? .03 : 0); if (slow > .6 && dpr > 1.1) { dpr = max(1.1, dpr - .3); slow = 0; resize(); } }
}
boat.setSail(SAILS[save.sail] || SAILS[0]); setPalette('golden', 0); resetBoat(0, 0, SUN_AZ); sea.target = .8; hud(); paintBeacons();
setInterval(() => { if (g.music.started && running()) g.music.tick(); }, 60); // the band keeps time even if a frame is late
window.greatLoop = { g, boat, world, step, U, cam, renderer, scene, startChallenge, openWater, CHALLENGES, setSky, render: () => renderer.render(scene, cam), save };
requestAnimationFrame(frame);
