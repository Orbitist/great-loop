import * as THREE from '../vendor/three.module.min.js';
import { U, PALETTES, CYCLE, setPalette, updatePalette, paletteName, SUN_AZ } from './palettes.js';
import { updateWaves, height, sea } from './waves.js';
import { makeSky, makeWater } from './scenery.js';
import { Boat, SAILS, BAND, clamp, wrap, bestTrim, NO_GO } from './boat.js';
import { World, loopDelta } from './world.js';
import { Music, SONGS, wobAt } from './music.js';
import { CHALLENGES as SAILING, starsFor } from './challenges.js';
import { FLIGHTS } from './flights.js';
import { Plane } from './plane.js';
import { Deep, subGeometry, propGeometry } from './deep.js';
import { mood } from './islands.js';
import { flatMaterial, glowSprite } from './scenery.js';
import { REALMS, CELL, FLYING, realm } from './realms.js';
const CHALLENGES = [...SAILING, ...FLIGHTS];

const { sin, cos, abs, min, max, PI, hypot } = Math, $ = s => document.querySelector(s);
THREE.ColorManagement.enabled = false;
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .4, 2600);
scene.add(makeSky(), makeWater());
const boat = new Boat(scene), plane = new Plane(scene), world = new World(scene);
let ship = boat; // whichever one you are in

// ---------- saved progress ----------
let save = { best: {}, sail: 0, taught: false, muted: false, found: ['home'], wings: false, invert: false, freed: false };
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
const clearOf = (x, z, pad) => { for (let k = 0; k < 60; k++) { let ok = true; for (const s of [...world.islands, ...world.beacons, ...world.planes]) { const dx = loopDelta(x - s.x), dz = loopDelta(z - s.z), d = hypot(dx, dz) || 1, R = (s.g && 'r' in s ? s.r || 48 : 30) + pad; if (d < R) { x += dx / d * (R - d + 1); z += dz / d * (R - d + 1); ok = false; } } if (ok) break; } return [x, z]; };
const placeIn = (id, a, d) => { const [cx, cz] = realm(id).at; return [cx * CELL + sin(a) * d, cz * CELL - cos(a) * d]; };
SAILING.forEach((c, i) => world.addBeacon(c, ...clearOf(...(c.realm === 'home' ? placeIn('home', SUN_AZ, 150) : placeIn(c.realm, i * 1.9, 130)), 24)));
FLIGHTS.forEach((c, i) => { const [x, z] = clearOf(...(c.realm === 'home' ? placeIn('home', SUN_AZ + .5, 105) : placeIn(c.realm, i * 1.7 + 2.4, 150)), 20); world.addPlane(c, x, z, c.realm === 'home' ? SUN_AZ - 1.1 : i * 1.3); });
const paintBeacons = () => { for (const b of world.beacons) b.beam.material.uniforms.c.value.set(starsOf(b.def) ? '#ffc94d' : '#ffffff'); };

const big = t => { const e = $('#big'); e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); };
const show = id => { for (const s of document.querySelectorAll('section')) s.classList.toggle('on', s.id === id); $('#hud').classList.toggle('on', !id); };
const fade = fn => { $('#fade').classList.add('on'); setTimeout(() => { fn(); setTimeout(() => $('#fade').classList.remove('on'), 60); }, 460); };
// ---------- swapping boat and plane ----------
function showShip(next) { ship = g.boat = next; boat.root.visible = boat.scarfMesh.visible = boat.pennant.visible = ship === boat; for (const w of world.wake) w.visible = ship === boat; world.wakePts.length = 0; plane.show(ship === plane); $('#hud').classList.toggle('fly', ship === plane); smoothY = null; }
function board(p, go = true) { // step aboard a moored plane where it floats
  plane.paint(p.def.colors); plane.reset(p.x, p.z, p.h); plane.h = boat.h; p.off = true; g.craft = p; showShip(plane); world.splash(0, 0, 16, 6); g.music.chime(); if (go) plane.takeOff(); g.flow = max(g.flow, .3); if (!save.wings) wingLesson = 0; dj(true);
}
function setSail(quiet) { // the plane stays moored right here, ready for next time
  if (ship !== plane) return; const p = g.craft, { x, z, h } = plane; if (p) { p.x = x + cos(h) * 15; p.z = z + sin(h) * 15; p.h = h; p.off = false; } const a = wrap(h - g.wind.to - PI), lim = NO_GO * 1.4; showShip(boat); resetBoat(x, z, abs(a) < lim ? wrap(g.wind.to + PI + (a < 0 ? -lim : lim)) : h); boat.y = height(0, 0); wingLesson = -1; coach(''); if (!quiet) { world.splash(0, 0, 18, 6); g.music.chime(); g.toast('Back under sail'); dj(true); }
}
let wingLesson = -1, wt = 0, smoothY = null;
const WINGS = () => [
  { say: `Slide sideways to turn. ${save.invert ? 'Pull back' : 'Push up'} to climb.`, ok: () => plane.airborne && plane.air > 5 },
  { say: 'Skim low over the waves to charge the drop', ok: () => plane.alt < 9 || plane.air > 22 },
  { say: 'Tap Land any time and you’ll glide down to the water', ok: () => plane.state === 'land' || plane.air > 34 },
];
function teachWings(dt) { if (wingLesson < 0) return; const L = WINGS()[wingLesson]; coach(L.say, 2); wt += dt; if (wt > 4 && L.ok()) { wt = 0; if (++wingLesson > 2) { wingLesson = -1; save.wings = true; store(); coach(''); } } }

// ---------- the DJ: every place, and the sky itself, has its own crate of songs ----------
const dj$ = { key: '', t: 0, recent: [] };
function dj(now = false, song = null) {
  const here = world.near(ship.x, ship.z), songs = save.freed && here.id === 'giants' ? ['waltz', 'halo', 'petals'] : here.songs, crate = song ? [song] : ship === plane ? [...FLYING, songs[0]] : songs, cur = g.music.nextSong || g.music.song; dj$.t = 0;
  const next = song || crate.find(k => k !== cur && !dj$.recent.includes(k)) || crate.find(k => k !== cur && k !== dj$.recent[0]) || crate[0]; dj$.recent = [next, ...dj$.recent.filter(k => k !== next)].slice(0, 4); g.music.setSong(next, now); return next;
}
// ---------- night over the giants, and the way down ----------
const NIGHT_STARS = 6, subTop = { g: new THREE.Group(), x: 0, z: 0, on: false, up: 0, no: false, d: 1e9 }; { const m = flatMaterial(); subTop.g.add(new THREE.Mesh(subGeometry(), m)); const p = new THREE.Mesh(propGeometry(), m); p.position.z = 4.7; subTop.g.add(p); subTop.lamp = glowSprite('#b9ffb0', 9, .8); subTop.lamp.position.set(.3, 5.6, -.5); subTop.g.add(subTop.lamp); subTop.g.scale.setScalar(1.5); subTop.g.rotation.order = 'YXZ'; subTop.g.visible = false; scene.add(subTop.g); }
let giantT = 0;
function nightfall() { // the party goes on, but the water is asking for you
  const a = boat.h + .25; [subTop.x, subTop.z] = clearOf(boat.x + sin(a) * 85, boat.z - cos(a) * 85, 10); subTop.h = a + 1.9; subTop.on = true; subTop.up = 0; subTop.no = false; setSky('moon', 7); g.music.muffle(1500, 2); g.music.groan(); coach(save.freed ? 'The old submarine is back' : 'Night falls. The giants don’t stop. Something is knocking under the water.', 8);
}
function watchNight(dt) {
  if (g.mode === 'free' && hereId === 'giants' && ship === boat && lesson < 0 && !save.freed && !subTop.on && totalStars() >= NIGHT_STARS && (giantT += dt) > 22) nightfall();
  if (subTop.on && (!g.free || hereId !== 'giants')) dawnAgain(); const s = subTop; s.g.visible = s.on; if (!s.on) { s.d = 1e9; return; }
  s.up = min(1, s.up + dt * .28); const x = loopDelta(s.x - ship.x), z = loopDelta(s.z - ship.z); s.d = hypot(x, z); if (s.d > 60) s.no = false; s.g.position.set(x, height(x, z) - .4 - 9 * (1 - s.up) ** 2, z); s.g.rotation.set(sin(g.time * .9) * .06, -s.h, sin(g.time * .7) * .09); s.lamp.material.opacity = sin(g.time * 5) > .2 ? .9 : .15;
}
function dawnAgain() { subTop.on = false; subTop.g.visible = false; giantT = -40; g.music.muffle(20000, .8); }
// The bright world breaks into pixels, then you are under it. The same, backwards, on the way up.
let dive = null;
const deep = new Deep(renderer, { music: () => g.music, coach: (t, s) => coach(t, s), toast: t => g.toast(t), big: t => big(t), buzz: v => navigator.vibrate?.(v),
  end: () => { if (!save.freed) { save.freed = true; store(); } g.music.chime(); ask('up', 'The giants are free', 'Stay and watch as long as you like. There’s a new sail waiting too.', [['Go up', surface], ['Stay', () => { ask(null); deep.stay = 1; setTimeout(() => { if (deep.on && !dive) ask('up2', 'Still waltzing', 'Ready when you are.', [['Go up', surface]]); }, 14000); }]]); } });
function goBelow() { if (dive) return; ask(null); coach(''); g.playing = false; g.music.muffle(260, .5); g.music.splash(1); g.music.setSong('giants', true); dive = { t: 0, down: true }; }
function surface() { if (dive) return; ask(null); coach(''); g.playing = false; dive = { t: 0, down: false }; }
function runDive(dt) {
  dive.t += dt; const T = 1.7; if (dive.t < T) return;
  if (dive.down && !deep.on) { subTop.on = subTop.g.visible = false; deep.enter(); document.body.classList.add('deep'); g.mode = 'deep'; g.music.cancelDrop(); $('#drop b').textContent = 'Pulse'; }
  else if (!dive.down && deep.on) { deep.on = false; document.body.classList.remove('deep'); $('#drop b').textContent = 'Drop'; g.music.muffle(20000, .3); mood.waltz = save.freed; status = null; for (const id of ['toast', 'big', 'place', 'score']) $('#' + id).classList.remove('on', 'pop'); const G = world.islands.filter(s => s.kind === 'giant' && s.realm === 'giants').sort((a, b) => a.d - b.d)[0], up = g.wind.to + PI + 1.1; if (G) { const [x, z] = clearOf(G.x - sin(up) * 125, G.z + cos(up) * 125, 14); resetBoat(x, z, Math.atan2(loopDelta(G.x - x), -loopDelta(G.z - z)) - .22); } else resetBoat(boat.x, boat.z, boat.h); g.mode = 'free'; hereId = 'giants'; skyN = 0; setSky(save.freed ? 'dawn' : 'ember', 0); giantT = -40; if (save.freed) { g.music.setSong('waltz', true); dj$.t = -60; coach('Up here, they’re waltzing', 7); } else dj(true); hud(); }
  g.playing = true; if (dive.t > T + 1.3) dive = null;
}
const diveK = () => dive ? dive.t < 1.7 ? dive.t / 1.7 : max(0, 1 - (dive.t - 1.7) / 1.3) : 0;
let hereId = 'home', dwell = 0;
function explore(dt) { // notice when you cross into another place
  if ((dj$.t += dt) > 84 && g.m.level < 2) dj();
  const L = world.near(ship.x, ship.z); if (L.id === hereId) { dwell = 0; return; } if ((dwell += dt) < 1.2) return; arrive(L);
}
function arrive(L, quiet) { const fresh = !save.found.includes(L.id); hereId = L.id; dwell = 0; skyN = 0; setSky(L.skies[0], quiet ? 0 : 9); dj(quiet); if (fresh) { save.found.push(L.id); store(); g.music.chime(); } const e = $('#place'); e.querySelector('b').textContent = L.name; e.querySelector('span').textContent = fresh ? `${save.found.length} of ${REALMS.length} places found` : ''; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
let skyN = 0;
function travel(id) { const L = realm(id); show(null); g.playing = false; g.mode = 'wait'; fade(() => { setSail(true); const [x, z] = clearOf(...placeIn(id, id === 'home' ? 0 : SUN_AZ + PI, id === 'home' ? 0 : 175), 22); g.home = { x, z, h: SUN_AZ }; openWater(); arrive(L, true); }); }

function resetBoat(x, z, h) { Object.assign(boat, { x, z, h, speed: 6, yaw: 0, steer: 0, airborne: false, vy: 0, ls: undefined, sv: 0 }); boat.trim = clamp(bestTrim(wrap(h - g.wind.to - PI)) + (Math.random() < .5 ? .2 : -.2)); world.wakePts.length = 0; camYaw = h; }

function openWater(quiet) {
  setSail(true); world.theme = null; world.clearCourse(); world.goHome(); g.showRest = false; g.free = true; g.ch = g.c = null; g.target = null; sea.target = .8; g.wind.speed = 13; $('#score').classList.remove('on');
  windBase = g.wind.to = 95 * PI / 180; if (!quiet) resetBoat(g.home?.x || 0, g.home?.z || 0, g.home?.h ?? SUN_AZ); g.mode = 'free'; g.playing = true; paintBeacons(); show(null); hud(); if (g.wasRace) { g.wasRace = false; const L = world.near(boat.x, boat.z); hereId = L.id; skyN = 0; setSky(L.skies[0], 0); dj(true); }
}
function startChallenge(c) {
  if (deep.on || dive) return;   if (g.free) { setSail(true); g.home = { x: boat.x, z: boat.z, h: wrap(boat.h + PI) }; }
  g.wasRace = true; wingLesson = -1; g.showRest = false; g.mode = 'wait'; g.playing = false; show(null); ask(null);
  fade(() => {
    world.clearCourse(); g.free = false; g.ch = c; g.c = { t: 0, score: 0 }; g.target = null; g.flow = c.charge ? .6 : .25; g.music.cancelDrop(); silent = null;
    setPalette(c.palette, 0); g.music.setSong(c.song || PALETTES[c.palette].song, true); world.theme = realm(c.realm); sea.target = c.sea; g.wind.speed = 14.5; windBase = g.wind.to = c.h + c.wind;
    showShip(c.fly ? plane : boat); if (c.fly) { plane.paint(c.colors); plane.reset(0, 0, c.h); camYaw = c.h; } else resetBoat(0, 0, c.h + (c.off || 0)); const path = c.setup(g); world.arrange(path, c.id.length * 31 + 5, c.realms);
    g.mode = 'count'; g.playing = true; g.count = Math.ceil(clockBeat) + 6; g.said = 9; g.toast(c.name); $('#score').classList.add('on'); coach(c.id === 'upwind' ? 'You can’t sail into the pale fan. Aim just beside it, then swing across.' : c.id === 'flight' ? 'Tap Drop when it’s full, then ride straight at the swell.' : c.id === 'feather' ? 'Your ring shows where you’ll come to rest.' : c.fly ? WINGS()[0].say : '', 6);
  });
}
function finish() {
  const c = g.ch, s = c.low && !c.rank ? g.c.t : g.c.score, n = starsFor(c, s), old = save.best[c.id], best = old === undefined || (c.low ? s < old : s > old);
  if (best) save.best[c.id] = s; store(); g.mode = 'result'; g.playing = false; g.music.chime(); $('#score').classList.remove('on');
  const R = $('#result'), star = $('#stars svg').innerHTML; R.querySelector('h2').textContent = n === 3 ? c.fly ? 'Beautifully flown' : 'Beautifully sailed' : n ? c.name : 'Not this time'; R.querySelector('.card>b').textContent = c.fmt(s);
  R.querySelector('.row').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'won' : ''}" style="animation-delay:${.35 + i * .22}s">${star}</svg>`).join('');
  R.querySelector('p').textContent = n < 3 ? `${best && old !== undefined ? 'New best. ' : ''}${'One Two Three'.split(' ')[n]} star${n ? 's' : ''} at ${c.fmt(c.stars[n])}${c.low ? ' or better' : ''}` : best && old !== undefined ? 'New best' : 'All three stars';
  setTimeout(() => { if (g.mode === 'result') { show('result'); hud(); } }, 900);
}
// ---------- menus ----------
function hud() { $('#stars b').textContent = totalStars(); }
function openMenu() {
  if (dive || !['free', 'race', 'count', 'deep'].includes(g.mode)) return; g.back = g.mode; g.mode = 'menu'; g.playing = false; show('menu');
  const row = c => { const p = PALETTES[c.palette], n = starsOf(c); return `<button data-i="${CHALLENGES.indexOf(c)}" style="background:linear-gradient(#2a225650,#2a225650),linear-gradient(100deg,${p.ridge},${p.mid})"><b>${c.name}</b><em class="st" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></em><span>${c.blurb}${c.id in save.best ? ` Best: ${c.fmt(save.best[c.id])}` : ''}</span></button>`; };
  $('#list').innerHTML = SAILING.map(row).join(''); $('#flist').innerHTML = FLIGHTS.map(row).join('');
  const here = world.near(ship.x, ship.z).id; $('#map').innerHTML = REALMS.map(L => { const p = PALETTES[L.skies[0]], ok = save.found.includes(L.id); return `<button data-id="${L.id}" ${ok ? '' : 'disabled'} class="${g.free && here === L.id ? 'sel' : ''}" style="background:linear-gradient(${p.top},${p.mid} 60%,${p.low})">${ok ? L.name : '?'}</button>`; }).join(''); $('#mapbox').style.display = g.free ? '' : 'none'; song$();
  const T = totalStars(); $('#sails').innerHTML = SAILS.map((s, i) => `<button data-i="${i}" class="${i === save.sail ? 'sel' : ''}" ${T < s.stars || s.deep && !save.freed ? 'disabled' : ''} style="background:linear-gradient(${s.a} 0 30%,${s.b} 30% 48%,${s.main} 48%)">${T < s.stars ? `${s.stars} stars` : s.deep && !save.freed ? 'Below' : s.name}</button>`).join('');
  $('#skies').innerHTML = CYCLE.map(k => { const p = PALETTES[k]; return `<button data-k="${k}" class="${paletteName() === k ? 'sel' : ''}" style="background:linear-gradient(${p.top},${p.mid} 60%,${p.low})">${p.name}</button>`; }).join('');
  $('#below').style.display = save.freed && g.free && !deep.on ? '' : 'none'; $('#resume').textContent = deep.on ? 'Keep diving' : g.ch ? `Back to ${g.ch.name}` : ship === plane ? 'Keep flying' : 'Keep sailing'; $('#stickway').textContent = save.invert ? 'Pull back to climb' : 'Push up to climb'; $('#skies').previousElementSibling.style.display = $('#skies').style.display = g.free ? '' : 'none';
}
const closeMenu = () => { g.mode = g.back; g.playing = true; show(null); };
$('#pause').onclick = openMenu; $('#resume').onclick = closeMenu;
$('#list').onclick = e => { const b = e.target.closest('button'); if (b) startChallenge(CHALLENGES[b.dataset.i]); };
$('#flist').onclick = $('#list').onclick; $('#map').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) travel(b.dataset.id); };
const song$ = () => { $('#song b').textContent = SONGS[g.music.nextSong || g.music.song].name; }; $('#skip').onclick = () => { dj(true); song$(); };
$('#stickway').onclick = () => { save.invert = !save.invert; store(); $('#stickway').textContent = save.invert ? 'Pull back to climb' : 'Push up to climb'; };
$('#sails').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { save.sail = +b.dataset.i; store(); boat.setSail(SAILS[save.sail]); for (const x of $('#sails').children) x.classList.toggle('sel', x === b); } };
$('#skies').onclick = e => { const b = e.target.closest('button'); if (b) { setSky(b.dataset.k, 3); closeMenu(); } };
$('#sound').onclick = () => { save.muted = !save.muted; store(); g.music.setMuted(save.muted); soundLabel(); }; const soundLabel = () => { $('#sound').textContent = save.muted ? 'Sound off' : 'Sound on'; }; soundLabel();
let asked = null; // the card at the bottom: a name, a line, and one or two things you can do
function ask(key, title, text, acts) { if (key === asked) return; asked = key; const e = $('#prompt'); e.classList.toggle('on', !!key); if (!key) return; e.querySelector('h3').textContent = title; e.querySelector('p').textContent = text; const q = e.querySelector('.acts'); q.textContent = ''; acts.forEach(([label, fn], i) => { const b = document.createElement('button'); b.textContent = label; if (i) b.className = 'quiet'; b.onclick = fn; q.append(b); }); }
$('#land').addEventListener('pointerdown', e => { e.stopPropagation(); if (!g.playing || ship !== plane) return; if (plane.state === 'land') { plane.takeOff(); return; } plane.land(); });
$('#ascend').onclick = () => { closeMenu(); surface(); }; $('#below').onclick = () => { closeMenu(); giantsNight(); };
$('#again').onclick = () => startChallenge(g.ch);
$('#next').onclick = () => startChallenge(CHALLENGES[(CHALLENGES.indexOf(g.ch) + 1) % CHALLENGES.length]);
$('#leave').onclick = () => { show(null); fade(() => openWater()); };
function giantsNight() { travel('giants'); setTimeout(() => { nightfall(); [subTop.x, subTop.z] = clearOf(boat.x + sin(boat.h) * 60, boat.z - cos(boat.h) * 60, 6); }, 1500); }
if ($('#skipdown')) $('#skipdown').onclick = () => { $('#play').onclick(); lesson = -1; coach(''); if (!save.found.includes('giants')) { save.found.push('giants'); store(); } giantsNight(); };
let skyT = 0; const setSky = (k, s) => { setPalette(k, s); skyT = 0; };

$('#play').onclick = () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
  if (!g.music.ctx) try { const ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }), song = g.music.song; g.music = new Music(ctx); g.music.song = song; g.music.setMuted(save.muted); ctx.resume(); g.music.start(); } catch (e) { console.warn('No audio here', e); }
  openWater(true); boat.speed = max(boat.speed, 5); if (!save.taught) lesson = 0; setTimeout(hud, 0);
};
const wake = () => { const c = g.music.ctx; if (c && c.state !== 'running' && !document.hidden) c.resume().catch(() => {}); };
addEventListener('pointerdown', wake); addEventListener('touchend', wake);
document.addEventListener('visibilitychange', () => { const c = g.music.ctx; if (document.hidden) { c?.suspend(); if (g.mode === 'race' || g.mode === 'deep') openMenu(); } else wake(); });

// ---------- first sail ----------
let lesson = -1, lt = 0, coachUntil = 0;
const coach = (t, secs = 1e9) => { const e = $('#coach'); if (t) e.textContent = t; e.classList.toggle('on', !!t); coachUntil = t ? g.time + secs : 0; };
const LESSONS = [
  { say: 'Slide your thumb left and right to steer', ok: () => abs(boat.steer) > .4, need: 1.2 },
  { say: 'Pull down to haul the sail in, push up to let it out', ok: () => abs(input.pulled) > .16, need: .1 },
  { say: 'Work the rope until the mast glows red. Blue means you’re slow.', ok: () => boat.eff > .85, need: 3.5 },
  { say: 'Good trim charges the drop', ok: () => g.flow > .5, need: .1, start: () => { g.flow = max(g.flow, .3); } },
  { say: 'Sail into the pillar of light when you want a challenge', ok: () => true, need: 6 },
];
function teach(dt) {
  if (lesson < 0) return; const L = LESSONS[lesson]; if (!L.on) { L.on = true; lt = 0; input.pulled = 0; L.start?.(); coach(L.say); }
  if (L.ok()) lt += dt; if (lt > L.need) { L.on = false; g.music.chime(); if (++lesson >= LESSONS.length) { lesson = -1; save.taught = true; store(); coach(''); } }
}

// ---------- one thumb: sideways is the tiller, up and down is the rope ----------
const input = { id: null, x0: 0, y0: 0, x: 0, y: 0, t: 0, moved: 0, pulled: 0, keys: {} }, RANGE = 200, stick = $('#stick'), nub = $('#stick i');
const pull = dy => { const d = clamp(boat.trim + dy / RANGE) - boat.trim; boat.trim += d; input.pulled += d; ropeT = g.time; }; let ropeT = -9;
const view = $('#view');
view.addEventListener('pointerdown', e => { if (!g.playing) return; if (input.id !== null) { fire(); return; } if (ship === plane && plane.state === 'water' && !g.ch && g.mode === 'free' && !asked) plane.takeOff(); Object.assign(input, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }); view.setPointerCapture?.(e.pointerId); stick.style.opacity = 1; draw(); });
view.addEventListener('pointermove', e => { if (e.pointerId !== input.id) return; const dx = e.clientX - input.x, dy = e.clientY - input.y; input.x = e.clientX; input.y = e.clientY; input.moved += hypot(dx, dy); if (ship === plane || deep.on) { const q = input.y - input.y0; if (abs(q) > 78) input.y0 = input.y - Math.sign(q) * 78; } else if (abs(dy) > abs(dx) * .6) pull(dy); const o = input.x - input.x0; if (abs(o) > 78) input.x0 = input.x - Math.sign(o) * 78; draw(); });
const lift = e => { if (e.pointerId !== input.id) return; input.id = null; stick.style.opacity = 0; if (performance.now() - input.t < 220 && input.moved < 12 && (g.flow >= 1 || deep.on)) fire(); };
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);
const draw = () => { const f = ship === plane || deep.on; stick.style.transform = `translate(${input.x0}px,${f ? input.y0 : input.y}px)`; nub.style.transform = `translate(${input.x - input.x0}px,${f ? input.y - input.y0 : 0}px)`; };
addEventListener('keydown', e => { input.keys[e.key] = 1; if (e.key === ' ' && g.playing) { e.preventDefault(); fire(); } if (e.key === 'l' && g.playing && ship === plane) plane.land(); if (e.key === 'Escape') g.mode === 'menu' ? closeMenu() : openMenu(); }); addEventListener('keyup', e => { input.keys[e.key] = 0; });
document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('touchmove', e => { if (!e.target.closest?.('.sheet')) e.preventDefault(); }, { passive: false });
$('#drop').addEventListener('pointerdown', e => { e.stopPropagation(); fire(); });
let silent = null; // when there is no audio, the drop still runs on the same bar clock
function fire() { if (deep.on) { if (g.playing) deep.pulse(); return; } if (!g.playing || g.flow < 1) return; const ok = g.music.started && running() ? g.music.drop() : !silent && (silent = { at: Math.ceil(clockBeat / 4) * 4 }, true); if (ok) { g.toast('Here it comes'); if (lesson === 3) lt = 9; } }
const running = () => g.music.ctx?.state === 'running';
function deepInput() { const k = input.keys; let s = 0, l = 0; if (input.id !== null) { const c = q => Math.sign(q) * max(0, abs(q) - .08) ** 1.2 * 1.12; s = c(clamp((input.x - input.x0) / 66, -1, 1)); l = c(clamp((input.y0 - input.y) / 66, -1, 1)); if (save.invert) l = -l; } if (k.ArrowLeft || k.a) s -= 1; if (k.ArrowRight || k.d) s += 1; if (k.ArrowUp || k.w) l += 1; if (k.ArrowDown || k.s) l -= 1; return { steer: clamp(s, -1, 1), lift: clamp(l, -1, 1), held: input.id !== null || !!(k.ArrowLeft || k.ArrowRight || k.ArrowUp || k.ArrowDown || k.a || k.d || k.w || k.s) }; }
function readInput(dt) {
  const k = input.keys; let s = 0; if (input.id !== null) { const q = clamp((input.x - input.x0) / 66, -1, 1); s = Math.sign(q) * max(0, abs(q) - .07) ** 1.25 * 1.1; }
  if (ship === plane) { let l = 0; if (input.id !== null) { const q = clamp((input.y0 - input.y) / 66, -1, 1); l = Math.sign(q) * max(0, abs(q) - .12) ** 1.2 * 1.17; } if (k.ArrowUp || k.w) l += 1; if (k.ArrowDown || k.s) l -= 1; plane.lift = clamp(save.invert && input.id !== null ? -l : l, -1, 1); if (k.ArrowLeft || k.a) s -= 1; if (k.ArrowRight || k.d) s += 1; plane.steer = clamp(s, -1, 1); return; }
  if (k.ArrowLeft || k.a) s -= 1; if (k.ArrowRight || k.d) s += 1; if (k.ArrowDown || k.s) pull(dt * 130); if (k.ArrowUp || k.w) pull(-dt * 130); boat.steer = clamp(s, -1, 1);
}
// Sails itself: used behind the title and by the tuning test.
function flybot() {
  const p = plane, T = g.target; let want = g.ch?.h ?? p.h, alt = 34; if (T) { want = Math.atan2(T.x - p.x, -(T.z - p.z)); alt = (T.y ?? 30) - 2; } if (p.state === 'water' && g.mode === 'race' && g.c.t < 1) p.takeOff();
  p.steer = clamp(wrap(want - p.h) * 2.4 + (g.sloppy || 0) * sin(g.time * 1.3) * 1.6 + (g.ch ? 0 : world.steerClear(p)), -1, 1); p.lift = clamp((alt - p.y) / 7 - p.vy * .05 + (g.sloppy || 0) * sin(g.time * .9), -1, 1);
  if (g.ch?.id === 'feather' && g.mode === 'race' && p.state === 'air' && T && p.settle() * (1 + (g.sloppy || 0) * .15) >= hypot(T.x - p.x, T.z - p.z)) p.land(); if (g.flow >= 1 && g.ch?.id !== 'feather') fire();
}
function autopilot() {
  if (ship === plane) return flybot();
  const up = g.wind.to + PI; let want = SUN_AZ + sin(g.time * .1) * .3;
  if (g.target) { const x = g.target.x - boat.x, z = g.target.z - boat.z, to = Math.atan2(x, -z), a = wrap(to - up); want = to; g.tack ??= 1; if (abs(a) < .84) { if (abs(a) > .52) g.tack = Math.sign(a); want = up + g.tack * .84; } } else if (g.ch) want = g.ch.h;
  else for (const s of world.islands) { const x = loopDelta(s.x - boat.x), z = loopDelta(s.z - boat.z), d = hypot(x, z), a = wrap(Math.atan2(x, -z) - want); if (d < 260 && abs(a) < Math.atan(((s.r || 45) + 34) / d)) want -= (Math.sign(a) || 1) * (Math.atan(((s.r || 45) + 40) / d) - abs(a)); }
  boat.steer = clamp(wrap(want - boat.h) * 2.2, -1, 1); boat.trim += clamp(bestTrim(boat.angle) + (g.sloppy || 0) * sin(g.time * .7) - boat.trim, -.02, .02); if (g.flow >= 1) fire();
}

// ---------- frame ----------
let camYaw = SUN_AZ, last = performance.now(), smooth = null, shake = 0, fov = 60, slow = 0, dpr = min(devicePixelRatio || 1, 2);
const camP = new THREE.Vector3(0, 6, 14), look = new THREE.Vector3(), tmp = new THREE.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cam.aspect = w / h; world.px.value = h * dpr * .9; if (deep.on) deep.resize(); } addEventListener('resize', resize); resize();
function readMusic(dt) {
  const M = g.music; let r;
  if (M.started && running()) { M.tick(); const now = M.ctx.currentTime - (M.ctx.outputLatency || M.ctx.baseLatency || 0); smooth = smooth === null || abs(now - smooth) > .12 ? now : smooth + dt + (now - smooth - dt) * .08; r = M.at(smooth); }
  else { smooth = null; const song = SONGS[M.song], b = clockBeat + dt * song.bpm / 60, level = silent ? (b < silent.at ? 0 : b < silent.at + 4 ? 2 : 3) : (g.playing && g.flow > .3 ? 1 : 0); if (silent && b > silent.at + 36) silent = null; r = { beat: b, song: M.song, level, pulse: Math.exp(-(b % (level ? 1 : 2)) * 3) * (level ? 1 : .5), snare: 0, wob: wobAt(M.song, b) }; }
  let dB = r.beat - clockBeat; if (dB < 0 || dB > 2) dB = dt * 2; clockBeat = r.beat;
  const m = g.m; m.wasLevel = m.level; Object.assign(m, r); const k = 1 - Math.exp(-dt * 3); m.groove += ((r.level === 1 ? .7 : r.level >= 2 ? 1 : .25) - m.groove) * k; m.drop += ((r.level === 3 ? 1 : 0) - m.drop) * (1 - Math.exp(-dt * (r.level === 3 ? 9 : 1.6))); return dB;
}
export function step(dt) {
  g.time += dt; const dB = readMusic(dt), m = g.m, paused = g.mode === 'menu';
  if (dive && !paused) runDive(dt); if (deep.on) { if (!paused) { deep.step(dt, m, g.bot ? g.deepBot?.() || { steer: 0, lift: 0, held: 1 } : g.playing ? deepInput() : { steer: 0, lift: 0 }); if (coachUntil && g.time > coachUntil) coach(''); } deepHud(); return; }
  watchNight(paused ? 0 : dt);
  const D = paused ? dt * .0 : dt; g.push = g.nudge || null; g.nudge = null;
  g.music.want = g.ch && g.mode !== 'result' ? 1 : g.playing && g.flow > .3 ? 1 : 0;
  if (g.playing) { g.bot ? autopilot() : readInput(dt); } else if (!paused) autopilot();
  // wind wanders a little in open water, and holds still for races
  if (g.free) { if (g.mode === 'free') explore(dt); g.wind.to = wrap(windBase + sin(g.time * .021) * .55); g.wind.speed = 13 + sin(g.time * .13) * 1.5; if (g.mode === 'free' && (skyT += dt) > 105) { const K = realm(hereId).skies; setSky(K[++skyN % K.length], 14); } }
  const flying = ship === plane, o = { wind: g.wind, m, rush: m.level === 3, flow: g.flow, time: g.time, push: g.push, accent: U.c_accent.value, canLand: g.free, avoid: flying && plane.state === 'land' ? world.steerClear(plane) : 0 }, x0 = ship.x, z0 = ship.z;
  if (g.mode === 'count') { const s = ship.speed; ship.step(D, o); ship.x = x0; ship.z = z0; ship.speed = min(s, 6); ship.vx = ship.vz = 0; } else if (!paused) ship.step(D, o);
  updateWaves(D, dB, ship.x - x0, ship.z - z0, g.ch ? g.ch.h + PI * (g.ch.id === 'flight' ? .95 : .8) : windBase, m);
  const air = paused ? 0 : ship.float(D, o); if (flying && air) { world.splash(0, 0, 34, 7); g.music.splash(.8); shake = .22; navigator.vibrate?.(25); if (g.free) g.toast('Down like a feather'); } else if (air > .35) { world.splash(0, 0, 26, 5 + min(5, air * 3)); g.music.splash(min(1, .3 + air * .4)); shake = min(.5, air * .3); g.addFlow(air * .02); if (air > 1.1 && g.playing) g.toast(`${air.toFixed(1)} s of air`); navigator.vibrate?.(20); }
  if (g.playing && g.mode !== 'count') { if (m.level < 2 && !g.music.pendingDrop && !silent) g.flow = clamp(g.flow + dt * (flying ? (!plane.airborne ? 0 : plane.alt < 8 ? .055 : .016) : boat.eff > .8 ? .034 : boat.eff > .5 ? .010 : -.012) * (g.ch?.charge || 1)); else if (m.level === 3) g.flow = max(0, g.flow - dt / 13); }
  if (m.level === 3 && m.wasLevel !== 3) { shake = .55; big('Drop'); if (!flying || plane.airborne) ship.speed += !flying ? 6 : plane.paced ? 3 : 12; navigator.vibrate?.([30, 40, 60]); }
  U.uOrg.value.set(ship.x, ship.z); U.uFog.value += ((flying ? 620 + min(330, plane.y * 5) : 620) - U.uFog.value) * min(1, dt); U.uBeat.value = m.beat; U.uTime.value = g.time; U.uPulse.value = m.pulse; U.uSnare.value = m.snare; U.uDrop.value = m.drop; U.uGroove.value = m.groove; U.uWob.value = m.wob; updatePalette(dt);
  camera(dt); const hit = world.update(max(D, 1e-4), g); if (hit && !paused && flying) { glance(hit, dt); } else if (hit && !paused) { boat.x += hit.x * min(hit.k, 14 * dt); boat.z += hit.z * min(hit.k, 14 * dt); boat.speed = max(3, boat.speed * (1 - dt * 1.6)); const away = Math.atan2(hit.x, -hit.z); boat.h = wrap(boat.h + clamp(wrap(away - boat.h), -1, 1) * dt * 1.3); }
  g.music.wind(ship.speed); if (!paused) rules(dt); overlay();
}
// Touching something in the air turns you along its side, whichever way you were already leaning, and lets go as soon as you point clear.
function glance(hit, dt) {
  const k = min(hit.k, max(60, plane.speed * 1.5) * dt); plane.x += hit.x * k; plane.z += hit.z * k;
  const q = wrap(plane.h - Math.atan2(hit.x, -hit.z)), side = abs(q) > 2.6 && abs(plane.steer) > .15 ? -Math.sign(plane.steer) : Math.sign(q) || 1; // q: how far the nose is from straight out
  if (abs(q) > 1.35) plane.h = wrap(plane.h - side * min(abs(q) - 1.3, 1) * dt * 3.6);
}
function rules(dt) {
  if (coachUntil && g.time > coachUntil) coach('');
  if (dive) return;
  if (g.mode === 'free') {
    if (ship === boat) teach(dt); else teachWings(dt); const B = ship === boat && world.beacons.find(b => b.d < 20), P = ship === boat && world.planes.find(p => p.d < 24 && !p.off); g.near = B;
    if (ship === boat && subTop.on && !subTop.no && subTop.d < 25) ask('sub', 'An old submarine', 'Rusted through, hatch open, engine running. The knocking is coming from right under the giants.', [['Go below', goBelow], ['Not now', () => { subTop.no = true; ask(null); }]]);
    else     if (P) ask('p' + P.def.id, `${P.def.craft}, a float plane`, `${P.def.name}: ${P.def.blurb}`, [['Start challenge', () => startChallenge(P.def)], ['Just fly', () => { ask(null); board(P); }]]);
    else if (B) ask('b' + B.def.id, B.def.name, B.def.blurb, [['Start', () => startChallenge(B.def)]]);
    else if (ship === plane && plane.state === 'water' && plane.touched && plane.speed < 7) ask('down', 'Safely down', 'Swap to your boat here, or head back up.', [['Set sail', () => { ask(null); setSail(); }], ['Take off', () => { ask(null); plane.takeOff(); }]]);
    else ask(null);
    const b = [...world.beacons, ...world.planes.filter(p => !p.off && p.d < 1e8)].sort((a, c) => (starsOf(a.def) > 0) - (starsOf(c.def) > 0) || a.d - c.d)[0]; g.target = { x: ship.x + (b.rx || 0), z: ship.z + (b.rz || 0) }; if (subTop.on) g.target = { x: ship.x + loopDelta(subTop.x - ship.x), z: ship.z + loopDelta(subTop.z - ship.z) }; else if (ship === plane || g.bot && !g.roam) g.target = null;
    if ((world.trailT -= dt) < 0 && lesson < 0 && ship === plane) { world.trailT = 7; if (plane.airborne) { let a = plane.h + (Math.random() - .5) * .8, x = ship.x + sin(ship.h) * 95, z = ship.z - cos(ship.h) * 95; const c = (Math.random() - .5) * .16, y0 = clamp(plane.y + (Math.random() - .6) * 22, 7, 90), k = Math.random() * 6; for (let i = 0; i < 13; i++) { x += sin(a) * 12; z -= cos(a) * 12; a += c; if (!world.islands.some(s => hypot(loopDelta(s.x - x), loopDelta(s.z - z)) < (s.r || 50) + 8)) world.addLight(x, z, max(5, y0 + sin(i * .5 + k) * 7)); } } }
    else if (world.trailT < 0 && lesson < 0) { world.trailT = 9; const up = g.wind.to + PI; let a = wrap(boat.h + (Math.random() - .5) * .7); const q = wrap(a - up); if (abs(q) < .95) a = up + (Math.sign(q) || 1) * .95; const c = (Math.random() - .5) * .16; let x = boat.x + sin(boat.h) * 45, z = boat.z - cos(boat.h) * 45; for (let i = 0; i < 11; i++) { x += sin(a) * 9; z -= cos(a) * 9; a += c; if (!world.islands.some(s => hypot(loopDelta(s.x - x), loopDelta(s.z - z)) < (s.r || 34) + 6)) world.addLight(x, z); } }
  } else if (g.mode === 'count') {
    const n = Math.ceil(g.count - clockBeat); if (n !== g.said && n <= 3) { g.said = n; if (n > 0) { big(n); g.music.light(); } else { big(g.ch.fly ? 'Fly!' : 'Sail!'); g.mode = 'race'; g.music.chime(); if (g.ch.fly) { plane.takeOff(); plane.speed = 12; } } } if (n > 12) g.count = Math.ceil(clockBeat) + 4;
    const [a, b] = g.ch.hud(g, g.c); $('#score b').textContent = a; $('#score span').textContent = b; g.target = world.gates[0] || world.buds[0] || world.pads[0] || world.lights[0] || (world.whale.on ? world.whale : null);
  } else if (g.mode === 'race') {
    g.c.t += dt; g.push = null; const done = g.ch.update(g, g.c, dt); g.nudge = g.push; const [a, b] = g.ch.hud(g, g.c); $('#score b').textContent = a; $('#score span').textContent = b; if (done) finish();
  }
}
function camera(dt) {
  const title = g.mode === 'title', res = g.mode === 'result', port = cam.aspect < 1, m = g.m;
  const f = ship === plane, up0 = f ? clamp(plane.alt / 8) : 0;
  camYaw += wrap(ship.h + ship.yaw * (f ? .1 : .25) - camYaw) * (1 - Math.exp(-dt * (f ? 2.7 : 1.9)));
  const yaw = title ? SUN_AZ + sin(g.time * .06) * .28 : res ? (camYaw += dt * .25) : camYaw, dist = (port ? 15.5 : 13) + (f ? (port ? 9 : 4) : 0) + m.drop * 3 + (title ? 3 : 0), up = (port ? 6.4 : 5) + m.drop * .8 + (f ? (port ? 3 : 1.2) - plane.vy * .12 : 0);
  const y = f ? ship.y : boat.y * .55; tmp.set(-sin(yaw) * dist, max(y + up, height(-sin(yaw) * dist, cos(yaw) * dist) + 2), cos(yaw) * dist);
  if (smoothY === null) { smoothY = y; camP.y = tmp.y; } smoothY += (y - smoothY) * (1 - Math.exp(-dt * (f ? 9 : 60)));
  camP.x = tmp.x; camP.z = tmp.z; camP.y += (tmp.y - camP.y) * (1 - Math.exp(-dt * (f ? 5 : 3.5))); shake = max(0, shake - dt * .9); const sx = sin(g.time * 47) * shake * .25, sy = cos(g.time * 39) * shake * .25;
  cam.position.set(camP.x + sx, camP.y + sy, camP.z); look.set(sin(yaw) * 9, smoothY + (port ? (title ? 4.6 : 3.7) : 3.4) - up0 * .8, -cos(yaw) * 9); cam.lookAt(look); cam.rotateZ(f ? plane.bank * .3 : -boat.yaw * .035);
  fov += ((port ? 66 : 50) + (f ? 3 : 0) + m.drop * 9 + clamp((ship.speed - (f ? 28 : 10)) / (f ? 24 : 14)) * 5 - m.pulse * m.drop * 1.6 - fov) * (1 - Math.exp(-dt * 5)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position);
}
const rope = $('#rope'), band = $('#rope u'), knob = $('#rope s'), charge = $('#charge'), dropB = $('#drop'), mark = $('#marker'), v3 = new THREE.Vector3(); let accent = '';
function overlay() {
  const a = '#' + U.c_accent.value.getHexString(); if (a !== accent) document.documentElement.style.setProperty('--accent', accent = a);
  const best = bestTrim(boat.angle), lo = clamp(best - BAND * .75), hi = clamp(best + BAND * .75), dead = abs(boat.angle) < NO_GO * .85; band.style.top = lo * 100 + '%'; band.style.height = (dead ? 0 : (hi - lo) * 100) + '%'; knob.style.top = boat.trim * 100 + '%'; rope.classList.toggle('good', boat.eff > .8); rope.classList.toggle('rest', lesson < 0 && g.time - ropeT > 1.1);
  charge.style.strokeDasharray = `${g.flow * 100} 100`; charge.style.opacity = g.flow > .02 ? 1 : 0; dropB.classList.toggle('full', g.flow >= 1 && g.m.level < 2);
  if (ship === plane) { const L = $('#land'); L.classList.toggle('on', plane.airborne && (g.free || g.ch?.id === 'feather')); const down = plane.state === 'land'; L.classList.toggle('up', down); L.lastElementChild.textContent = down ? 'Climb' : 'Land'; }
  pointAt(g.target, ship, cam);
}
function pointAt(target, from, cam) {
  if (target && g.playing && !asked) { const x = target.x - from.x, z = target.z - from.z, d = hypot(x, z); (deep.on ? v3.set(target.x, target.y, target.z) : v3.set(x, target.y ?? 7, z)).project(cam); const behind = v3.z > 1, W = innerWidth, H = innerHeight; let sx = (v3.x * .5 + .5) * W, sy = (-v3.y * .5 + .5) * H; if (behind) { sx = W - sx; sy = H; } const off = behind || sx < 30 || sx > W - 30, cx = clamp(sx, 40, W - 74), cy = clamp(sy, H * .2, H * .62); const ang = off ? (sx < W / 2 ? -90 : 90) : 180; mark.style.opacity = off || (g.free && d > 60) ? 1 : 0; mark.style.transform = `translate(${cx}px,${off ? H * .42 : max(H * .16, cy - 46)}px)`; mark.firstChild.style.transform = `rotate(${ang}deg)`; mark.lastChild.textContent = `${Math.round(d)} m`; } else mark.style.opacity = 0;
}
let hullN = -1, status = null, ringN = 0;
function deepHud() { // the ring on the button closes on every heavy beat: that is when to tap
  const a = deep.status, a2 = deep.detail; if (a + a2 !== status) { status = a + a2; $('#score b').textContent = a; $('#score span').textContent = a2; } $('#score').classList.toggle('on', !!a); if (deep.hull !== hullN) { hullN = deep.hull; $('#hull').innerHTML = '<i></i>'.repeat(max(0, hullN)) + '<i class="out"></i>'.repeat(max(0, 6 - hullN)); $('#hull').setAttribute('aria-label', `Hull ${hullN} of 6`); }
  const fight = ['fight', 'queen'].includes(deep.act), h = ((g.m.beat / 2) % 1 + 1) % 1; dropB.classList.toggle('ready', fight && deep.reach); dropB.classList.toggle('full', fight && deep.reach && (h < .2 || h > .8)); eelTags(h); charge.style.strokeDasharray = `${h * 100} 100`; charge.style.opacity = fight ? 1 : 0; pointAt(deep.target(), deep, deep.cam); const c = deep.calm > .5 ? '#fff0b0' : '#e08a3c'; if (c !== accent) document.documentElement.style.setProperty('--accent', accent = c);
}
// A square on every eel you could go for: marks for the hits it has left, and a second square that closes on it with the beat.
const tagEls = Array.from({ length: 5 }, () => { const e = document.createElement('div'); e.className = 'eel'; e.innerHTML = '<i></i><u></u><b></b><span></span>'; $('#hud').prepend(e); return e; });
function eelTags(h) {
  const T = g.playing && !asked ? deep.tags() : [], W = innerWidth, H = innerHeight;
  tagEls.forEach((e, i) => {
    const t = T[i]; if (t) v3.copy(t.p).project(deep.cam); const on = !!t && v3.z < 1 && abs(v3.x) < .98 && v3.y > -.98 && v3.y < .56; e.style.opacity = on ? 1 : 0; if (!on) return;
    e.style.transform = `translate(${(v3.x * .5 + .5) * W}px,${(-v3.y * .5 + .5) * H}px)`; e.classList.toggle('reach', t.reach); e.classList.toggle('hot', t.hot); e.children[1].style.transform = `scale(${t.reach ? 2.2 - 1.2 * h : 1})`;
    const pips = '▮'.repeat(t.left) + '▯'.repeat(t.full - t.left); if (e.children[2].textContent !== pips) e.children[2].textContent = pips; const word = t.hot ? t.warn : ''; if (e.children[3].textContent !== word) e.children[3].textContent = word;
  });
}
function paint() { const k = diveK(); if (deep.on) deep.render(undefined, undefined, 1 + Math.round(k * 13), k * .6); else if (dive) { deep.resize(); deep.post.uniforms.dark.value = k * .75; deep.render(scene, cam, 1 + Math.round(k * k * 13), k); } else renderer.render(scene, cam); }
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (g.manual) return; step(clamp(raw, .001, .05)); paint();
  // drop resolution before dropping frames
  if (raw < .2) { slow = slow * .97 + (raw > .0215 ? .03 : 0); if (slow > .6 && dpr > 1.1) { dpr = max(1.1, dpr - .3); slow = 0; resize(); } }
}
boat.setSail(SAILS[save.sail] || SAILS[0]); setPalette('golden', 0); resetBoat(0, 0, SUN_AZ); mood.waltz = save.freed; sea.target = .8; hud(); paintBeacons();
setInterval(() => { if (g.music.started && running()) g.music.tick(); }, 60); // the band keeps time even if a frame is late
window.greatLoop = { get ship() { return ship; }, plane, board, setSail, travel, dj, REALMS, SAILING, FLIGHTS, g, boat, world, step, U, cam, renderer, scene, startChallenge, openWater, CHALLENGES, setSky, render: paint, save, deep, nightfall, giantsNight, goBelow, surface, subTop, get dive() { return dive; } };
requestAnimationFrame(frame);
