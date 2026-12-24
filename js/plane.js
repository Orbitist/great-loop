// The float plane. It answers to the same fields as the boat (x, z, y, h, speed...), so the world,
// the camera and the challenges treat whichever one you are in the same way.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, flatMaterial, glowSprite } from './scenery.js';
import { height } from './waves.js';
import { clamp, wrap, strip } from './boat.js';
const { sin, cos, abs, min, max, PI, exp } = Math;
const damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt));
export const CEILING = 128, CRUISE = 30;

export function planeGeometry(s) { // s: {hull, a, b}
  const b = new Builder(), S = new THREE.SphereGeometry(1, 12, 8), sm = { flat: false }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, c, h, n = 7) => new THREE.CylinderGeometry(a, c, h, n);
  b.add(S, s.hull, { pos: [0, 2.35, -.4], scale: [.86, .92, 2.7], ...sm }).add(cyl(.2, .74, 3.9, 9), s.hull, { pos: [0, 2.5, 2.7], rot: [PI / 2 - .06, 0, 0], ...sm }).add(cyl(.72, .82, .8, 12), s.a, { pos: [0, 2.35, -2.75], rot: [PI / 2, 0, 0] }).add(S, '#fff1dc', { pos: [0, 2.35, -3.2], scale: [.3, .3, .5], ...sm });
  b.add(box(11.4, .2, 1.9), '#fff3df', { pos: [0, 3.45, -.7] }); for (const q of [-1, 1]) { b.add(box(1.7, .23, 1.94), s.a, { pos: [q * 4.9, 3.46, -.7] }).add(box(.7, .24, 1.96), s.b, { pos: [q * 3.6, 3.46, -.7] }).add(cyl(.05, .05, 2.6, 5), '#fff1dc', { pos: [q * 1.75, 2.6, -.7], rot: [0, 0, -q * .92] });
    b.add(S, s.b, { pos: [q * 1.55, .18, -.35], scale: [.44, .42, 2.9], ...sm }).add(S, '#fff3df', { pos: [q * 1.55, .34, -.35], scale: [.36, .34, 2.7], ...sm }); for (const z of [-1.4, .9]) b.add(cyl(.06, .06, 1.9, 5), '#fff1dc', { pos: [q * 1.1, 1.2, z], rot: [0, 0, q * .5] }); b.add(box(.06, .5, 1.3), '#ffe9a8', { pos: [q * .8, 2.75, -.75], glow: .85 }); }
  b.add(box(4, .14, 1.1), s.a, { pos: [0, 2.75, 4.2] }).add(box(.14, 1.7, 1.3), s.a, { pos: [0, 3.5, 4.3], rot: [-.25, 0, 0] }).add(box(1.1, .5, .1), '#ffe9a8', { pos: [0, 3, -1.9], rot: [.5, 0, 0], glow: .85 });
  return b.geometry();
}
const PROP = () => { const b = new Builder(); for (let i = 0; i < 3; i++) b.add(new THREE.BoxGeometry(.26, 1.5, .08).translate(0, .8, 0), '#fff3df', { rot: [0, 0, i * PI * 2 / 3] }); return b.geometry(); };
export function planeModel(s) { const g = new THREE.Group(), body = new THREE.Mesh(planeGeometry(s), flatMaterial({ cloth: .16 })), prop = new THREE.Mesh(PROP(), flatMaterial({ double: true })); prop.position.set(0, 2.35, -3.4); g.add(body, prop); g.rotation.order = 'YXZ'; return { g, body, prop }; }

const TN = 44;
export class Plane {
  constructor(scene) {
    Object.assign(this, { plane: true, x: 0, z: 0, y: 0, vy: 0, h: 0, speed: 0, steer: 0, lift: 0, yaw: 0, bank: 0, pitch: 0, vx: 0, vz: 0, eff: .5, angle: 1, trim: .5, air: 0, alt: 0, airborne: false, state: 'water', cruise: CRUISE, sink: 0, floor: 0 });
    const M = planeModel({ hull: '#ff7b54', a: '#ffb347', b: '#ffb347' }); this.root = M.g; this.body = M.body; this.prop = M.prop; scene.add(M.g);
    this.lamps = [-1, 1].map(s => { const l = glowSprite(s < 0 ? '#ff8f7a' : '#8ff5ff', 2.2, .8); l.position.set(s * 5.75, 3.45, -.7); M.g.add(l); return l; });
    this.trails = [-1, 1].map(() => { const m = strip(TN, '#ffffff', .5); m.material.depthWrite = false; scene.add(m); return { m, pts: [] }; });
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#1c1446', transparent: true, opacity: .3, depthWrite: false, depthTest: false })); this.shadow.renderOrder = 1; scene.add(this.shadow); this.show(false);
  }
  paint(s) { this.body.geometry.dispose(); this.body.geometry = planeGeometry(s); }
  show(on) { this.root.visible = this.shadow.visible = on; for (const t of this.trails) { t.m.visible = on; t.pts.length = 0; } }
  reset(x, z, h) { Object.assign(this, { x, z, h, y: height(0, 0), vy: 0, speed: 0, yaw: 0, steer: 0, lift: 0, bank: 0, pitch: 0, alt: 0, air: 0, sink: 0, state: 'water', cruise: CRUISE, paced: false, hold: 0 }); for (const t of this.trails) t.pts.length = 0; }
  takeOff() { if (this.state === 'water' || this.state === 'land') { this.state = this.alt > 4 ? 'air' : 'run'; this.hold = 1.6; this.touched = false; } }
  land() { if (this.state === 'air') { this.state = 'land'; this.sink = 0; } }
  get airspeed() { return this.state === 'land' ? (this.alt > 14 ? 24 : 15) : 0; }
  step(dt, o) {
    const S = this.state, rush = o.rush; let v = 0, k = .7;
    if (S === 'run') { v = 34; k = .85; } else if (S === 'air') { v = this.cruise - this.vy * .28 + (rush ? (this.paced ? 4 : 20) : 0); k = rush ? 1.5 : .7; } else if (S === 'land') { v = this.airspeed; k = .9; } else { v = abs(this.steer) > .2 && this.speed < 5 ? 3 : 0; k = .8; }
    this.speed = damp(this.speed, v, k, dt); if (S === 'run' && this.speed > 17) { this.state = 'air'; this.vy = 4; this.air = 0; }
    this.yaw = damp(this.yaw, clamp(this.steer + (o.avoid || 0), -1, 1) * (S === 'water' ? .8 : 1.02), S === 'water' ? 3 : 3.4, dt); this.h = wrap(this.h + this.yaw * dt);
    this.vx = sin(this.h) * this.speed; this.vz = -cos(this.h) * this.speed; if (o.push) { this.vx += o.push.x; this.vz += o.push.z; }
    this.x += this.vx * dt; this.z += this.vz * dt; this.hold = max(0, (this.hold || 0) - dt);
  }
  // Returns how hard it just touched down (0 if it did not), so the caller can splash.
  float(dt, o) {
    const sh = sin(this.h), ch = cos(this.h), H = (f, r) => height(sh * f + ch * r, -ch * f + sh * r), s = (H(2, 0) + H(-2, 0) + H(0, 1.6) + H(0, -1.6)) / 4, m = o.m; let hit = 0, pitch = 0;
    this.alt = this.y - s; this.airborne = this.state === 'air' || this.state === 'land';
    if (this.state === 'air') {
      this.air += dt; let want = this.lift * 15 + (this.hold ? 7 : 0); want = min(want, (CEILING - this.y) * .8);
      const room = this.alt - 2.4; if (room + want * .45 < 0) want = max(want, -room * 2.4);   // the air just over the water holds you up
      if (this.up) want = max(want, 15); this.vy = damp(this.vy, want, 3.2, dt); this.y = max(this.y + this.vy * dt, s + .9); pitch = clamp(this.vy / 34, -.42, .42);
      this.sink = o.canLand && this.lift < -.5 && this.alt < 4.2 && !this.hold ? this.sink + dt : 0; if (this.sink > .7) this.land();
    } else if (this.state === 'land') {
      const want = -clamp((this.over ? this.y - this.over : this.alt) * .5, this.over ? 0 : 2.4, 13); this.vy = damp(this.vy, want, 3, dt); this.y += this.vy * dt; pitch = this.alt < 7 ? .1 : -.12;
      if (this.y <= s + .05) { hit = .8; this.y = s; this.state = 'water'; this.touched = true; }
    } else { this.y = damp(this.y, s, 14, dt); this.vy = 0; pitch = Math.atan((H(2.6, 0) - H(-2.6, 0)) / 5.2) * .6 + (this.state === 'run' ? .1 : 0); }
    this.up = false;
    this.pitch = damp(this.pitch, pitch, 5, dt); this.bank = damp(this.bank, this.airborne ? -this.yaw * .72 : Math.atan((H(0, 1.6) - H(0, -1.6)) / 3.2) * .6, 5, dt);
    const nod = this.airborne ? sin(m.beat * PI) * .035 * m.groove : 0; this.root.position.set(0, this.y + (this.airborne ? .12 * m.pulse * m.groove : 0), 0); this.root.rotation.set(this.pitch, -this.h, this.bank + nod);
    this.prop.rotation.z += dt * (this.state === 'water' ? 3 + this.speed : 26); for (const l of this.lamps) l.material.opacity = .35 + .55 * m.pulse;
    const k = clamp(1 - this.alt / 110, .25, 1); this.shadow.position.set(0, s + .2, 0); this.shadow.scale.setScalar(.65 + this.alt * .012); this.shadow.material.opacity = .34 * k * clamp((this.alt - .3) / 2.5);
    this.root.updateMatrixWorld(); this.tt = (this.tt || 0) - dt; const add = this.tt <= 0; if (add) this.tt = .045; const v = new THREE.Vector3();
    this.trails.forEach((t, j) => { v.set((j ? 1 : -1) * 5.7, 3.45, .2).applyMatrix4(this.root.matrixWorld); const p = { x: v.x + this.x, y: v.y, z: v.z + this.z, k: this.airborne ? clamp((abs(this.yaw) - .2) * 1.6 + m.drop, .12, 1) : 0 }; if (add || !t.pts.length) { t.pts.unshift(p); if (t.pts.length > TN) t.pts.pop(); } else t.pts[0] = p;
      const P = t.m.geometry.attributes.position; for (let i = 0; i < TN; i++) { const q = t.pts[min(i, t.pts.length - 1)], w = q.k * (1 - i / TN) * (.09 + .1 * m.drop * (.6 + .4 * m.wob)); P.setXYZ(i * 2, q.x - this.x, q.y - w, q.z - this.z); P.setXYZ(i * 2 + 1, q.x - this.x, q.y + w, q.z - this.z); } P.needsUpdate = true; t.m.material.color.copy(o.accent); t.m.material.opacity = .4 + .5 * m.drop; });
    return hit;
  }
  // Where would you come to rest if you landed now? Same rules as above, run ahead of time.
  settle() { let v = this.speed, a = max(0, this.alt), d = 0, dt = .1, vy = min(0, this.vy); for (let i = 0; i < 260; i++) { if (a > .05) { vy = damp(vy, -clamp(a * .5, 2.4, 13), 3, dt); a += vy * dt; v = damp(v, a > 14 ? 24 : 15, .9, dt); } else { v = damp(v, 0, .8, dt); if (v < 4) break; } d += v * dt; } return d; }
}
