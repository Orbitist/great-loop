// The boat: how she looks, and how she sails.
// Heading 0 points at -Z and grows clockwise. `wind.to` is the heading the wind blows towards.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, flatMaterial, glowSprite } from './scenery.js';
import { height, sea } from './waves.js';

const { sin, cos, abs, min, max, PI } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const wrap = a => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const DEG = PI / 180;
export const NO_GO = 38 * DEG;

// How fast each angle to the wind is: nothing head to wind, best with it on the side.
export function polar(a) {
  a = abs(a) / DEG;
  if (a < 30) return 0; if (a < 48) return (a - 30) / 18 * .74; if (a < 95) return .74 + (a - 48) / 47 * .26;
  if (a < 130) return 1; return 1 - (a - 130) / 50 * .2;
}
export const bestTrim = a => 1 - clamp((abs(a) / DEG - 42) / 125);   // 1 = hauled in tight, 0 = right out
export const BAND = .17;
export const boomAngle = trim => (8 + 74 * (1 - trim)) * DEG;

export const SAILS = [
  { name: 'Sunrise', stars: 0, main: '#fff3df', a: '#ff7b54', b: '#ffb347', hull: '#c8452f' },
  { name: 'Lagoon',  stars: 3, main: '#eafff8', a: '#1fb7a6', b: '#7be0c6', hull: '#1c6e7d' },
  { name: 'Orchid',  stars: 6, main: '#ffeafa', a: '#c04bd0', b: '#ff8fc7', hull: '#5b3aa6' },
  { name: 'Midnight', stars: 9, main: '#24306f', a: '#6f8cff', b: '#ffe08a', hull: '#141c4d' },
  { name: 'Koi',     stars: 12, main: '#ffffff', a: '#ff4d4d', b: '#ffffff', hull: '#f2f2f2' },
  { name: 'Aurora',  stars: 16, main: '#0f2b52', a: '#4dffc3', b: '#c07bff', hull: '#0c4a5a' },
  { name: 'Blossom', stars: 22, main: '#fff4f8', a: '#ff94bd', b: '#8fe3c0', hull: '#a8527f' },
  { name: 'Comet',  stars: 28, main: '#2a1a52', a: '#ffd166', b: '#ff6f91', hull: '#3a1250' },
  { name: 'Prism',  stars: 34, main: '#ffffff', a: '#8ff5ff', b: '#ffb3e6', hull: '#7b5fe0' },
  { name: 'Rust',   deep: true, stars: 0, main: '#5f8a5e', a: '#a5502a', b: '#1f6338', hull: '#1f6338' },
];

function hullGeometry() {
  // Lofted sections: [z, half beam, sheer height, keel depth]
  const S = [[2.5, .62, .78, .05], [1.7, .92, .66, .32], [.6, 1.12, .60, .46], [-.6, 1.08, .64, .46], [-1.8, .78, .78, .34], [-2.8, .34, .98, .12], [-3.45, .03, 1.16, -.35]];
  const cols = 9, pos = [], idx = [];
  for (const [z, b, h, k] of S) for (let i = 0; i < cols; i++) { const u = i / (cols - 1) * 2 - 1, q = abs(u); pos.push(Math.sign(u) * b * Math.pow(q, .55), -k + (h + k) * Math.pow(q, 2.3), z); }
  for (let s = 0; s < S.length - 1; s++) for (let i = 0; i < cols - 1; i++) { const a = s * cols + i, b = a + cols; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const c = pos.length / 3; pos.push(0, .45, 2.5); for (let i = 0; i < cols - 1; i++) idx.push(c, i + 1, i); idx.push(c, 0, cols - 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function deckGeometry() {
  const S = [[2.45, .58, .70], [1.7, .86, .58], [.6, 1.05, .52], [-.6, 1.01, .56], [-1.8, .72, .70], [-2.8, .30, .90], [-3.35, .02, 1.08]], pos = [], idx = [];
  for (const [z, b, h] of S) pos.push(-b, h, z, b, h, z);
  for (let i = 0; i < S.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const SLOW = new THREE.Color('#2f8cff'), MID = new THREE.Color('#a45cff'), FAST = new THREE.Color('#ff2f2a');
const NU = 9, NV = 6;
class Sail { // a triangle of cloth: rows go up the luff, columns run back to the leech
  constructor(stripe) {
    const n = (NU + 1) * (NV + 1), idx = [], fx = new Float32Array(n * 2);
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.stripe = stripe;
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aFx', new THREE.BufferAttribute(fx, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, flatMaterial({ double: true, cloth: .72 })); this.mesh.frustumCulled = false;
  }
  paint(s) { const A = new THREE.Color(); for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) { A.set(this.stripe ? (i < 2 ? s.a : i < 4 ? s.b : s.main) : (i < 3 ? s.b : s.a)); this.col.set([A.r, A.g, A.b], (i * (NV + 1) + j) * 3); } this.g.attributes.color.needsUpdate = true; }
  shape(tack, head, clew, belly, side, luff, t) { // corners as [x,y,z]
    const P = this.pos;
    for (let i = 0; i <= NU; i++) { const u = i / NU; for (let j = 0; j <= NV; j++) { const v = j / NV * (1 - u) , roach = sin(u * PI) * .16 * j / NV, k = (i * (NV + 1) + j) * 3;
      const b = belly * side * sin(PI * min(1, j / NV * .95 + .02)) * (1 - u * .75) * (.6 + .4 * sin(PI * (u * .8 + .2))), f = luff * sin(t * 17 + j * 1.6 + u * 5) * j / NV * .28;
      for (let q = 0; q < 3; q++) P[k + q] = tack[q] + (head[q] - tack[q]) * u + (clew[q] - tack[q]) * (v + roach * .5);
      P[k] += (b + f) * this.nx; P[k + 2] += (b + f) * this.nz; } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}

export class Boat {
  constructor(scene) {
    this.x = 0; this.z = 0; this.y = 0; this.vy = 0; this.h = 0; this.speed = 0; this.trim = .25; this.steer = 0; this.yaw = 0; this.eff = 0; this.angle = 1; this.boom = .6; this.heel = 0; this.pitch = 0; this.air = 0; this.airborne = false; this.vx = 0; this.vz = 0;
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); scene.add(this.root);
    this.hullMat = flatMaterial({ double: true, cloth: .22 });
    this.body = new THREE.Mesh(new THREE.BufferGeometry(), this.hullMat); this.tilt.add(this.body);
    this.boomG = new THREE.Group(); this.boomG.position.set(0, 1.45, -.75); this.tilt.add(this.boomG);
    // the spars and rails are the trim gauge: red when the sail is catching the wind, blue when it is not
    this.sparMat = flatMaterial(); this.sparMat.uniforms.uGlow.value = .8; this.good = 0; const bb = new Builder(), sp = new Builder(); bb.add(new THREE.CylinderGeometry(.075, .075, 3.0, 7), '#ffffff', { pos: [0, 0, 1.5], rot: [PI / 2, 0, 0] });
    sp.add(new THREE.CylinderGeometry(.075, .12, 6.7, 8), '#ffffff', { pos: [0, 3.95, -.75] }); for (const x of [-1, 1]) sp.add(new THREE.BoxGeometry(.1, .13, 4.4), '#ffffff', { pos: [x * .93, .7, .1] });
    this.boomG.add(new THREE.Mesh(bb.geometry(), this.sparMat)); this.tilt.add(new THREE.Mesh(sp.geometry(), this.sparMat));
    this.aura = glowSprite('#ffffff', 1, .5); this.aura.scale.set(2.6, 9, 1); this.aura.position.set(0, 4.1, -.75); this.tilt.add(this.aura);
    this.main = new Sail(true); this.main.nx = 1; this.main.nz = 0; this.boomG.add(this.main.mesh);
    this.jib = new Sail(false); this.tilt.add(this.jib.mesh);
    // sailor, leaning out against the heel, with a scarf that grows as the music does
    const s = new Builder(), sph = new THREE.IcosahedronGeometry(1, 1);
    s.add(new THREE.CapsuleGeometry(.2, .36, 3, 8), '#ffcf4a', { pos: [0, .42, 0] }).add(sph, '#8a5038', { pos: [0, .95, 0], scale: .2 }).add(sph, '#e4573d', { pos: [0, 1.05, .01], scale: [.22, .15, .22] })
      .add(new THREE.CapsuleGeometry(.075, .42, 2, 6), '#ffcf4a', { pos: [.2, .48, .2], rot: [1.1, 0, .3] }).add(new THREE.CapsuleGeometry(.075, .42, 2, 6), '#ffcf4a', { pos: [-.2, .48, .2], rot: [1.1, 0, -.3] });
    this.sailor = new THREE.Mesh(s.geometry(), flatMaterial({ cloth: .4 })); this.sailor.position.set(0, .62, 1.55); this.tilt.add(this.sailor);
    this.lamp = glowSprite('#ffd9a0', 1.6, .75); this.lamp.position.set(0, 7.35, -.75); this.tilt.add(this.lamp);
    this.SN = 18; this.scarf = Array.from({ length: this.SN }, () => new THREE.Vector3());
    this.scarfMesh = strip(this.SN, '#ff5a4d'); scene.add(this.scarfMesh);
    this.pennant = strip(7, '#ff5a4d'); scene.add(this.pennant);
    this.setSail(SAILS[0]);
  }
  setSail(s) {
    this.sail = s; this.main.paint(s); this.jib.paint(s);
    const b = new Builder();
    b.add(hullGeometry(), s.hull, { flat: false }).add(deckGeometry(), '#e8b072', { flat: false });
    b.add(new THREE.BoxGeometry(1.0, .34, 1.35), '#fff1dc', { pos: [0, .8, -.95] }).add(new THREE.BoxGeometry(1.04, .1, 1.5), s.a, { pos: [0, 1.0, -.95] });
    b.add(new THREE.BoxGeometry(.06, .06, 1.0), '#8a5a3a', { pos: [0, .95, 2.3] }).add(new THREE.BoxGeometry(.1, .8, .34), '#8a5a3a', { pos: [0, .25, 2.65] });
    b.add(new THREE.CylinderGeometry(.012, .012, 7.1, 4), '#fff1dc', { pos: [0, 4.05, -2.05], rot: [-.39, 0, 0] });
    this.body.geometry.dispose(); this.body.geometry = b.geometry();
    this.scarfMesh.material.color.set(s.a); this.pennant.material.color.set(s.b);
  }
  // `o`: wind {to, speed}, music state m, and assist flags
  step(dt, o) {
    const { wind, m } = o, drop = m.drop;
    this.angle = wrap(this.h - (wind.to + PI));                     // + means wind from port
    const a = abs(this.angle), best = bestTrim(this.angle), off = this.trim - best;
    this.off = off; this.best = best;
    const fit = clamp(1 - max(0, abs(off) - BAND * .55) / .55); this.eff = a < NO_GO * .85 ? 0 : fit * fit;
    const p = polar(this.angle);
    let target = wind.speed * p * (.22 + .78 * this.eff); target = max(target, a < NO_GO ? 1.2 : 2.4);
    if (o.rush) target = max(target, 11) * 1.55 + 3;                  // riding the drop
    const slope = (height(sin(this.h) * 3, -cos(this.h) * 3) - height(-sin(this.h) * 3, cos(this.h) * 3)) / 6;
    if (!this.airborne) target -= slope * 9;                         // surf down the faces
    this.speed = damp(this.speed, target, target > this.speed ? .75 : (o.rush ? .3 : .42), dt);
    const turn = (this.airborne ? .35 : 1) * (.62 + .38 * clamp(this.speed / 9));
    this.yaw = damp(this.yaw, this.steer * 1.25 * turn, 5, dt); this.h = wrap(this.h + this.yaw * dt);
    const lee = this.eff * sin(a) * .5 * -Math.sign(this.angle) * -1;
    this.vx = sin(this.h) * this.speed + cos(this.h) * lee; this.vz = -cos(this.h) * this.speed + sin(this.h) * lee;
    if (o.push) { this.vx += o.push.x; this.vz += o.push.z; }
    this.x += this.vx * dt; this.z += this.vz * dt;
  }
  // Called after the waves have moved: float, leap, land.
  float(dt, o) {
    const sh = sin(this.h), ch = cos(this.h), H = (f, r) => height(sh * f + ch * r, -ch * f + sh * r);
    const s = (H(2.4, 0) + H(-2.2, 0) + H(0, 1) + H(0, -1)) / 4, sv = clamp((s - (this.ls ?? s)) / dt, -14, 14); this.ls = s;
    this.sv = damp(this.sv || 0, sv, 14, dt); let landed = 0;
    if (this.airborne) {
      this.vy -= 11.5 * dt; this.y += this.vy * dt; this.air += dt;
      if (this.y <= s) { landed = this.air; this.airborne = false; this.hit = max(0, this.sv - this.vy); this.y = s; this.vy = this.sv; this.dip = min(1.1, this.hit * .07); }
    } else {
      const fall = this.vy - 11.5 * dt;
      if (this.vy > 3.5 && this.sv < fall - .25 && this.speed > 11) { this.airborne = true; this.air = 0; this.vy += o.rush ? 1.4 : .3; }
      else { this.y = damp(this.y, s, 16, dt); this.vy = this.sv; }
    }
    this.dip = damp(this.dip || 0, 0, 4, dt);
    const side = Math.sign(this.angle) || 1, wantBoom = boomAngle(this.trim) * side;
    this.boom = damp(this.boom, wantBoom, 5, dt);
    const pit = this.airborne ? clamp(this.vy * .04, -.3, .35) : Math.atan((H(2.6, 0) - H(-2.4, 0)) / 5) * .85, roll = Math.atan((H(0, 1.3) - H(0, -1.3)) / 2.6) * .6;
    this.pitch = damp(this.pitch, pit, this.airborne ? 3 : 8, dt);
    const press = clamp(this.speed / 15) * (.35 + .65 * this.eff) * sin(clamp(abs(this.angle), 0, PI * .9));
    this.heel = damp(this.heel, side * press * .36 + this.yaw * .16, 3.2, dt);
    this.root.position.set(0, this.y - this.dip * .7 + .02, 0); this.root.rotation.y = -this.h; this.tilt.rotation.set(this.pitch, 0, -this.heel + roll);
    // cloth
    const t = o.time, m = o.m, luff = clamp(-(this.off || 0) * 2.4 - .25) + (abs(this.angle) < NO_GO ? .8 : 0), full = (.22 + .5 * this.eff) * (1 + .22 * m.pulse * (m.groove + m.drop)) * (1 - luff * .7);
    this.boomG.rotation.y = this.boom;
    this.main.shape([0, .12, .05], [0, 5.6, .02], [0, .1, 2.95], full, side, luff, t);
    const jb = this.boom * .62, cl = [sin(jb) * 2.35, .95, -3.15 + cos(jb) * 2.35]; this.jib.nx = cos(jb); this.jib.nz = -sin(jb);
    this.jib.shape([0, 1.12, -3.2], [0, 6.3, -1.0], cl, full * .8, side, luff, t + 1);
    const glow = clamp((this.eff - .82) / .18) * (.13 + .10 * m.pulse) + m.drop * (.18 + .25 * m.wob);
    this.main.mesh.material.uniforms.uGlow.value = this.jib.mesh.material.uniforms.uGlow.value = damp(this.main.mesh.material.uniforms.uGlow.value, glow, 8, dt);
    this.sailor.position.x = damp(this.sailor.position.x, clamp(-this.heel * 2.0, -.68, .68), 4, dt); this.sailor.rotation.z = this.heel * 1.2; this.sailor.rotation.y = -this.steer * .5;
    this.sailor.scale.y = 1 + .06 * m.pulse * m.groove;
    this.good = damp(this.good, clamp((this.eff - .2) / .6), 6, dt); const q = this.good, C = this.sparMat.uniforms.uTint.value;
    if (q < .5) C.copy(SLOW).lerp(MID, q * 2); else C.copy(MID).lerp(FAST, q * 2 - 1); this.aura.material.color.copy(C); this.lamp.material.color.copy(C); this.aura.material.opacity = (.22 + .3 * q) * (.8 + .4 * m.pulse);
    this.lamp.material.opacity = .45 + .4 * m.pulse;
    this.ribbons(dt, o);
    return landed;
  }
  ribbons(dt, o) {
    const { wind, m } = o, v = new THREE.Vector3(), wx = sin(wind.to) * wind.speed - this.vx, wz = -cos(wind.to) * wind.speed - this.vz, wl = Math.hypot(wx, wz) || 1;
    this.root.updateMatrixWorld();
    const run = (pts, anchor, len, wav) => {
      pts[0].copy(anchor);
      for (let i = 1; i < pts.length; i++) { const p = pts[i]; p.x += wx * dt * .9; p.z += wz * dt * .9; p.y += (sin(o.time * 6 - i * .7) * wav - .55) * dt * (1 + i * .15); v.copy(p).sub(pts[i - 1]); const d = v.length() || 1; p.copy(pts[i - 1]).addScaledVector(v, len / d); }
    };
    const a = new THREE.Vector3(0, .78, .12); this.sailor.localToWorld(a);
    run(this.scarf, a, .15 + .13 * o.flow + .12 * m.drop, 2.6 + 2 * m.groove); setStrip(this.scarfMesh, this.scarf, .15, .5);
    this.pts ??= Array.from({ length: 7 }, () => new THREE.Vector3()); const b = new THREE.Vector3(0, 7.3, -.75); this.tilt.localToWorld(b);
    run(this.pts, b, .2, 3); setStrip(this.pennant, this.pts, .22, .1); this.wl = wl;
  }
}
export function strip(n, color, opacity = 1) {
  const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
  for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: opacity < 1, opacity })); m.frustumCulled = false; return m;
}
function setStrip(mesh, pts, w, tail) {
  const P = mesh.geometry.attributes.position; pts.forEach((p, i) => { const k = w * (1 - (1 - tail) * i / (pts.length - 1)); P.setXYZ(i * 2, p.x, p.y - k / 2, p.z); P.setXYZ(i * 2 + 1, p.x, p.y + k / 2, p.z); }); P.needsUpdate = true;
}
