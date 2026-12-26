// Under Giants' Dance. A small world of its own: murky, rusty and drawn in coarse dithered pixels, in the green of
// an early-2000s Escort (Amazon Green Metallic). The giants up top are not dancing for joy. Eels are at their ankles.
// It has its own scene and shader; main.js hands it the thumb, the beat and the band, and asks it for frames.
import * as THREE from '../vendor/three.module.min.js';
import { Builder } from './scenery.js';
import { clamp, wrap } from './boat.js';
const { sin, cos, abs, min, max, PI, exp, hypot, random, acos, floor } = Math, TAU = PI * 2;
const damp = (a, b, k, dt) => a + (b - a) * (1 - exp(-k * dt)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k;
export const FLOOR = -70, ESCORT = '#1f6338', RUST = '#a5502a', RANGE = 34, HULL = 6;
const CENTRE = V(0, 0, -40), ARENA = 175, EEL_HP = 8, FIRST_HP = 4, QUEEN_HP = 40;

const u = v => ({ value: v });
const D = { uTime: u(0), uBeat: u(0), uPulse: u(0), uCalm: u(0), uVis: u(88), uEye: u(V()), uLampP: u(V()), uLampD: u(V(0, 0, -1)), uPing: u(new THREE.Vector4(0, 0, 0, -99)), uPingA: u(0) };
const COMMON = /* glsl */`
uniform float uTime,uBeat,uPulse,uCalm,uVis,uPingA;uniform vec3 uEye,uLampP,uLampD;uniform vec4 uPing;
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float bayer(vec2 q){vec2 p=floor(mod(q,4.));float a=mod(p.x+p.y*2.,4.);vec4 r=p.y<.5?vec4(0,8,2,10):p.y<1.5?vec4(12,4,14,6):p.y<2.5?vec4(3,11,1,9):vec4(15,7,13,5);return ((p.x<.5?r.x:p.x<1.5?r.y:p.x<2.5?r.z:r.w)+.5)/16.;}
vec3 murk(vec3 d){float y=d.y*.5+.5;
  vec3 a=mix(vec3(.016,.075,.045),vec3(.06,.25,.14),smoothstep(.15,.62,y));a=mix(a,vec3(.13,.45,.26),smoothstep(.6,1.,y));
  vec3 b=mix(vec3(.04,.17,.13),vec3(.13,.42,.29),smoothstep(.15,.62,y));b=mix(b,vec3(.62,.86,.58),smoothstep(.6,1.,y));return mix(a,b,uCalm);}`;
export function deepMaterial({ alpha = 1, double = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...D, uTint: u(new THREE.Color(1, 1, 1)), uGlow: u(0), uAlpha: u(alpha), uRust: u(0) }, vertexColors: true, side: double ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `attribute vec2 aFx;varying vec3 vC,vW,vN,vO;varying vec2 vF;void main(){vC=color;vF=aFx;vO=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `precision highp float;varying vec3 vC,vW,vN,vO;varying vec2 vF;uniform vec3 uTint;uniform float uGlow,uAlpha,uRust;${COMMON}
    void main(){
      vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 q=vW-uEye;float d=length(q);vec3 v=-q/d;float edge=1.-abs(dot(n,v));
      if(uAlpha+edge*edge*.7<bayer(gl_FragCoord.xy))discard;                       // see-through, one missing pixel at a time
      float ru=max(vF.x,uRust),big=n3(vO*.55)*.65+n3(vO*1.9)*.35;
      vec3 rust=mix(vec3(.30,.12,.06),vec3(.72,.34,.14),n3(vO*3.1));
      vec3 b=mix(vC*uTint,rust,smoothstep(.62,.68,big+ru*.42)*step(.01,ru));
      b*=.82+.3*n3(vO*2.3+7.);
      float l=n.y*.5+.5,lit=floor((l*.8+edge*.25)*4.)/4.;
      float sky=.42+.58*smoothstep(-75.,-2.,vW.y);
      vec3 c=b*mix(vec3(.20,.42,.29),mix(vec3(.86,1.34,.95),vec3(1.05,1.18,.86),uCalm),lit)*sky*(1.+.5*uCalm);
      vec3 L=vW-uLampP;float ld=length(L);L/=ld;float cone=smoothstep(.80,.90,dot(L,uLampD))*(1.-.6*uCalm);
      c+=b*vec3(1.35,1.12,.62)*cone*max(dot(n,-L)*.8+.2,0.)/(1.+ld*ld/900.);
      float ca=n3(vec3(vW.xz*.16+uTime*.25,uTime*.3));c+=b*vec3(.9,1.,.6)*smoothstep(.44,.5,ca)*smoothstep(.56,.5,ca)*max(n.y,0.)*(.12+.95*uCalm);
      float pr=distance(vW,uPing.xyz);c+=vec3(.55,1.,.72)*uPingA*(exp(-abs(pr-uPing.w)*.55)*.95+.12*step(pr,uPing.w));
      c+=vec3(.10,.30,.18)*pow(edge,3.);
      float g=clamp(vF.y+uGlow,0.,1.2);c=mix(c,vC*uTint*1.25,g);
      float f=1.-exp(-pow(d/uVis,1.5));c=mix(c,murk(q/d),clamp(f*(1.-g*.45),0.,1.));
      gl_FragColor=vec4(c,1.);}`,
  });
}

// A body that is a string of points: eels, and the old one that hides under them.
const RING = 7;
class Tube {
  constructor(n, colors, r) {
    this.n = n; this.r = r; const g = new THREE.BufferGeometry(), N = n * RING, idx = [], c = new THREE.Color(), col = [], fx = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < RING; j++) { const spine = j === 0 && i % 2 === 0; c.set(spine ? colors[2] : j < 2 || j > 5 ? colors[0] : colors[1]); if (i % 4 > 1 && !spine) c.multiplyScalar(.72); col.push(c.r, c.g, c.b); fx.push(.55, spine ? 1 : 0); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RING; j++) { const a = i * RING + j, b = i * RING + (j + 1) % RING; idx.push(a, b, a + RING, b, b + RING, a + RING); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, deepMaterial({ alpha: .78, double: true })); this.mesh.frustumCulled = false; this.pts = Array.from({ length: n }, () => V());
  }
  draw() {
    const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal, p = this.pts, t = Tube.t, s = Tube.s, q = Tube.q;
    for (let i = 0; i < this.n; i++) {
      t.subVectors(p[max(0, i - 1)], p[min(this.n - 1, i + 1)]).normalize(); s.set(t.z, 0, -t.x); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize(); q.crossVectors(t, s).normalize(); const k = i / (this.n - 1), w = this.r * (i ? min(1, .72 + k * 2.4) : .6) * (1 - k ** 2.2 * .94);
      for (let j = 0; j < RING; j++) { const a = j / RING * TAU, fin = j === 0 ? 1.55 : 1, x = s.x * sin(a) + q.x * cos(a), y = s.y * sin(a) + q.y * cos(a), z = s.z * sin(a) + q.z * cos(a), o = i * RING + j; P.setXYZ(o, p[i].x + x * w * fin, p[i].y + y * w * fin, p[i].z + z * w * fin); N.setXYZ(o, x, y, z); }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  follow(gap) { const p = this.pts, d = Tube.t; for (let i = 1; i < this.n; i++) { d.subVectors(p[i], p[i - 1]); const L = d.length() || 1; p[i].copy(p[i - 1]).addScaledVector(d, gap / L); } }
}
Tube.t = V(); Tube.s = V(); Tube.q = V();

const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n), ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);
function eelHead(colors) { // looks down -Z, jaw hung on its own hinge
  const g = new THREE.Group(), mat = deepMaterial(), b = new Builder().add(ico(1, 1), colors[0], { pos: [0, .25, -.5], scale: [1.05, .72, 1.75], sway: .5 }), j = new Builder().add(ico(1, 1).translate(0, 0, -.7), colors[1], { scale: [.85, .3, 1.35], sway: .5 });
  for (const s of [-1, 1]) { b.add(ico(.3, 1), '#ff9a3c', { pos: [s * .78, .62, -1.1], glow: 1 }); for (let i = 0; i < 4; i++) { b.add(cone(.12, .62, 4), '#e8f0c8', { pos: [s * (.72 - i * .14), -.22, -.9 - i * .38], rot: [PI, 0, 0], glow: .4 }); j.add(cone(.1, .5, 4), '#e8f0c8', { pos: [s * (.6 - i * .12), .3, -.7 - i * .34], glow: .4 }); } }
  const jaw = new THREE.Mesh(j.geometry(), mat); jaw.position.set(0, -.12, .1); g.add(new THREE.Mesh(b.geometry(), mat), jaw); g.userData = { jaw, mat }; return g;
}
const EEL = ['#3d5a2c', '#7a6a34', '#c9ff9a'], OLD = ['#4a3320', '#8a4a26', '#ffb45c'];

export function subGeometry() { // nose at -Z
  const b = new Builder(), S = new THREE.SphereGeometry(1, 12, 8), r = { sway: .2 }; // aFx.x is rust down here
  b.add(S, ESCORT, { scale: [1.75, 1.7, 4.3], ...r }).add(cyl(1.0, 1.35, 1.9, 9), ESCORT, { pos: [0, 2.1, -.3], scale: [1, 1, 1.35], ...r }).add(cyl(1.15, 1.15, .28, 9), '#6d4a2c', { pos: [0, 3.05, -.3], scale: [1, 1, 1.35], sway: .9 });
  for (const z of [-2.2, 0, 2.2]) b.add(new THREE.TorusGeometry(1.72 - abs(z) * .1, .12, 4, 14), '#174427', { pos: [0, 0, z], sway: .8 });
  b.add(cyl(.1, .1, 1.8, 5), '#7b5a38', { pos: [.3, 3.9, -.3], sway: 1 }).add(box(.32, .32, .8), '#7b5a38', { pos: [.3, 4.8, -.5], sway: 1 });
  for (const s of [-1, 1]) { for (const z of [-1.9, -.6, .7]) b.add(cyl(.42, .42, .2, 8), '#8a5a34', { pos: [s * 1.62, .35, z], rot: [0, 0, PI / 2], sway: .8 }).add(cyl(.28, .28, .24, 8), '#ffe08a', { pos: [s * 1.66, .35, z], rot: [0, 0, PI / 2], glow: .95 }); b.add(box(2.2, .16, 1.1), ESCORT, { pos: [s * 1.7, -.1, 3], ...r }); }
  b.add(box(.18, 2.6, 1.2), ESCORT, { pos: [0, .3, 3.7], ...r }).add(new THREE.TorusGeometry(1.15, .12, 4, 12), '#7b5a38', { pos: [0, 0, 4.5], sway: 1 }).add(cyl(.75, .9, .6, 9), '#7b5a38', { pos: [0, -.5, -4.0], rot: [PI / 2, 0, 0], sway: 1 }).add(cyl(.6, .6, .3, 9), '#fff0b0', { pos: [0, -.5, -4.35], rot: [PI / 2, 0, 0], glow: 1 });
  return b.geometry();
}
export const propGeometry = () => { const b = new Builder(); for (let i = 0; i < 4; i++) b.add(box(.42, 1.0, .1).translate(0, .5, 0), '#a8763c', { rot: [0, .5, i * PI / 2], sway: .7 }); return b.geometry(); };

const STONE = '#8f8096', DARK = '#6d5f78', MOSS = '#3f7a52';
class Giant {
  constructor(scene, x, z, h, spikes) {
    this.x = x; this.z = z; this.h = h; this.calm = 0; this.eels = []; this.root = new THREE.Group(); this.root.position.set(x, 0, z); this.root.rotation.y = h; scene.add(this.root); const mat = deepMaterial({ alpha: .8 }); this.mat = mat;
    const M = (b, p, x, y, z) => { const m = new THREE.Mesh(b.geometry(), mat); m.position.set(x, y, z); p.add(m); return m; };
    this.pelvis = M(new Builder().add(cyl(12, 11, 18, 8), STONE, { pos: [0, 6, 0] }).add(ico(12, 1), DARK, { pos: [0, -3, 0], scale: [1.35, .5, .9] }).add(cyl(13, 13, 1.4, 8), MOSS, { pos: [0, -1, 0] }), this.root, 0, -4, 0);
    const lump = (b, R0, R1, L, n) => { b.add(cyl(R0, R1, L, 8).translate(0, -L / 2, 0), STONE); for (let i = 0; i < n; i++) { const a = random() * TAU, y = -4 - random() * (L - 8); b.add(ico(1.2 + random() * 1.3, 0), random() < .5 ? MOSS : DARK, { pos: [cos(a) * R1 * 1.0, y, sin(a) * R1 * 1.0] }); } return b; };
    this.legs = [-1, 1].map(s => {
      const hip = M(lump(new Builder().add(ico(6.8, 1), DARK), 6.4, 5.2, 30, 7), this.pelvis, s * 9.5, -3, 0), knee = M(lump(new Builder().add(ico(5.8, 1), DARK, { pos: [0, 0, -1] }), 5, 4.2, 29, 6), hip, 0, -30, 0), foot = M(new Builder().add(box(9, 5, 15), DARK, { pos: [0, -1.6, -3] }).add(box(8, 3, 5), STONE, { pos: [0, -2.4, -11] }).add(ico(4.8, 1), STONE), knee, 0, -29, 0);
      const cuff = new THREE.Mesh(new Builder().add(new THREE.TorusGeometry(5.0, .7, 5, 12), RUST, { rot: [PI / 2, 0, 0], sway: 1 }).geometry(), mat); cuff.position.y = -26; knee.add(cuff); return { s, hip, knee, foot };
    });
    const f = new Builder(); if (spikes) for (let i = 0; i < 46; i++) { const a = random() * TAU, r = 7 + random() * 21, h = 3 + random() * 6; f.add(cone(.8 + random() * .5, h, 5), '#6e5138', { pos: [cos(a) * r, h / 2 - .6, sin(a) * r], rot: [(random() - .5) * .5, 0, (random() - .5) * .5], sway: 1 }); }
    this.spikes = new THREE.Mesh(spikes ? f.geometry() : new THREE.BufferGeometry(), deepMaterial()); this.spikes.visible = !!spikes; this.spikes.position.set(x, FLOOR, z); scene.add(this.spikes);
    // sparks crawl the shins, a handful of raw pixels at a time
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(30 * 6), 3)); this.arc = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#dcffc4' })); this.arc.frustumCulled = false; this.arc.visible = false; scene.add(this.arc); this.down = [0, 0];
  }
  spark() { const P = this.arc.geometry.attributes.position, a = V(), b = V(); let k = 0; for (const L of this.legs) for (let j = 0; j < 3; j++) { const w = random() * TAU; a.set(cos(w) * 5.6, -4 - random() * 22, sin(w) * 5.6); for (let i = 0; i < 5; i++) { b.copy(a).add(V((random() - .5) * 6, (random() - .5) * 9, (random() - .5) * 6)); const A = L.knee.localToWorld(a.clone()), B = L.knee.localToWorld(b.clone()); P.setXYZ(k++, A.x, A.y, A.z); P.setXYZ(k++, B.x, B.y, B.z); a.copy(b); } } P.needsUpdate = true; }
  // mode: 'cheer' as heard from above, 'pain' once you know, 'still' in the hush, 'waltz' at last
  dance(dt, m, mode, hurt) {
    const B = m.beat, own = mode === 'pain' && !hurt ? 'free' : mode; this.calm = damp(this.calm, own === 'pain' || own === 'cheer' ? 0 : 1, 1.4, dt); let lift = [0, 0], px = 0, py = 0, tw = 0, roll = 0;
    if (own === 'cheer') { lift = [0, 1].map(i => 9 * max(0, sin(PI * (B / 2 + i))) ** 1.2); px = 2.5 * sin(B * PI / 2); tw = .12 * sin(B * PI / 2); }
    else if (own === 'pain') { lift = [0, 1].map(i => 15 * max(0, sin(PI * (B + i))) ** .6); const j = m.pulse; px = 3 * sin(B * PI) + (random() - .5) * 1.4 * j; tw = .22 * sin(B * PI) + .1 * sin(B * 7.3); py = -2.2 * j; roll = .09 * sin(B * PI + 1); }
    else if (own === 'free') { px = 1.2 * sin(m.t * .5 + this.x); lift = [.6 + .6 * sin(m.t * .5), 0]; }
    else if (own === 'waltz') { const b = B / 3 + (this.x > 0 ? 1 : 0), p = ((B % 3) + 3) % 3, side = floor(b) & 1; px = 6.5 * sin(PI * b - PI / 2); roll = -.07 * sin(PI * b - PI / 2); py = -1.2 * cos(p / 3 * TAU); tw = .2 * sin(PI * b * .5); lift[side] = 7 * max(0, sin(PI * clamp(p / 1.1))); lift[1 - side] = 3.2 * max(0, sin(PI * clamp((p - 1) / .9))) + 2.2 * max(0, sin(PI * clamp((p - 2) / .9))); this.root.rotation.y += dt * .11; }
    const k = own === 'pain' ? 22 : 7; this.l0 = damp(this.l0 || 0, lift[0], k, dt); this.l1 = damp(this.l1 || 0, lift[1], k, dt); this.px = damp(this.px || 0, px, k, dt); this.py = damp(this.py || 0, py, k, dt); this.tw = damp(this.tw || 0, tw, k, dt); this.ro = damp(this.ro || 0, roll, k, dt);
    this.pelvis.position.set(this.px * .55, -4 + this.py * .5, 0); this.pelvis.rotation.set(0, this.tw, this.ro); let stomp = 0;
    this.legs.forEach((L, i) => { const up = max(0, (i ? this.l1 : this.l0) + this.py * .5), a = acos(1 - min(up, 24) / 60); L.hip.rotation.set(-a, 0, -this.ro - this.px * .006); L.knee.rotation.x = 2 * a; L.foot.rotation.x = -a; const d = up < 1.2; if (d && !this.down[i] && own === 'pain') stomp = 1; this.down[i] = d; });
    this.root.updateMatrixWorld(true); this.spikes.position.y = FLOOR - 11 * this.calm; this.mat.uniforms.uTint.value.setRGB(1 + .25 * this.calm, 1 + .2 * this.calm, 1); return stomp;
  }
}

function seabed(scene) {
  const g = new THREE.PlaneGeometry(760, 760, 76, 76).rotateX(-PI / 2), P = g.attributes.position, c = new THREE.Color(), col = [], fx = [];
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = hypot(x, z + 40); P.setY(i, FLOOR + sin(x * .06) * cos(z * .05) * 2.2 + random() * 1.4 - (hypot(x, z + 40) < 22 ? 9 * (1 - hypot(x, z + 40) / 22) : 0) + max(0, r - 170) * .22); c.set(random() < .5 ? '#3c5f42' : '#4a6a44'); col.push(c.r, c.g, c.b); fx.push(.3, 0); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(fx, 2)); g.computeVertexNormals(); scene.add(new THREE.Mesh(g, deepMaterial()));
  const b = new Builder(), R = (a, z) => a + random() * (z - a);
  for (let i = 0; i < 60; i++) { const a = random() * TAU, r = R(60, 210); b.add(ico(R(2, 7), 0), random() < .5 ? '#3a5a44' : '#4d4a3c', { pos: [cos(a) * r, FLOOR + 1, sin(a) * r - 40], rot: [random() * 3, random() * 3, 0], sway: .35 }); }
  for (let i = 0; i < 80; i++) { const a = random() * TAU, r = R(30, 200), h = R(4, 11); b.add(cone(R(.5, 1.1), h, 5), '#6e5138', { pos: [cos(a) * r, FLOOR + h / 2 - .5, sin(a) * r - 40], rot: [R(-.4, .4), 0, R(-.4, .4)], sway: 1 }); }
  for (let i = 0; i < 14; i++) { const h = 34 - abs(i - 6.5) * 3.2; for (const s of [-1, 1]) b.add(new THREE.TorusGeometry(h * .5, .8, 4, 7, PI * .5), '#6d4a2c', { pos: [118 + i * 5.5, FLOOR + 1, 6 + i * 3 + s * 1], rot: [0, .5 + (s < 0 ? PI : 0), 0], sway: 1 }); } // ribs of an old ship
  for (let k = 0; k < 5; k++) { const a = k * 1.35 + .6, x = cos(a) * 128, z = sin(a) * 128 - 40; for (let i = 0; i < 26; i++) b.add(new THREE.TorusGeometry(1.5, .45, 4, 8), '#6d4a2c', { pos: [x + sin(i * .3 + k) * 2, FLOOR + i * 2.75, z], rot: [0, i % 2 ? PI / 2 : 0, 0], scale: [.8, 1.15, 1], sway: 1 }); } // chains up to nobody knows what
  // an old green compact, parked where it stopped
  const car = (geo, c, x, y, z, o = {}) => { const m = new THREE.Matrix4().makeRotationY(.7).setPosition(36, FLOOR + 2.6, 62); b.add(geo.translate(x, y, z).applyMatrix4(m), c, { sway: .5, ...o }); };
  car(box(4.2, 1.5, 10.2), ESCORT, 0, .3, 0); car(box(3.7, 1.5, 4.8), ESCORT, 0, 1.7, .5); car(box(3.76, 1.0, 3.9), '#16251c', 0, 1.75, .5, { sway: 0 }); for (const s of [-1, 1]) { for (const z of [-3.1, 3.2]) car(cyl(1, 1, .7, 10).rotateZ(PI / 2), '#1a1a18', s * 2, -.5, z); car(box(.9, .5, .2), '#ffe08a', s * 1.4, .5, -5.1, { glow: s > 0 ? .9 : 0, sway: 0 }); }
  b.add(new THREE.TorusGeometry(20, 1.6, 5, 18), '#6d4a2c', { pos: [0, FLOOR + 1.5, -40], rot: [PI / 2, 0, 0], sway: 1 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; b.add(cone(1.3, 9, 5), '#7b5a38', { pos: [cos(a) * 18, FLOOR + 5, -40 + sin(a) * 18], rot: [sin(a) * -.6, 0, cos(a) * .6], sway: 1 }); }
  scene.add(new THREE.Mesh(b.geometry(), deepMaterial()));
}
function ceiling(scene) { // the sky, from under it
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), new THREE.ShaderMaterial({ uniforms: D, side: THREE.BackSide, depthWrite: false, vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`, fragmentShader: `precision highp float;varying vec3 vD;${COMMON}void main(){gl_FragColor=vec4(murk(normalize(vD)),1.);}` })); dome.frustumCulled = false; dome.renderOrder = -9; scene.add(dome);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(PI / 2), new THREE.ShaderMaterial({ uniforms: D, side: THREE.DoubleSide, vertexShader: `varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vW;${COMMON}void main(){vec3 q=vW-uEye;float d=length(q);float a=n3(vec3(vW.xz*.07,uTime*.35)),b=n3(vec3(vW.zx*.15+4.,uTime*.5));float k=smoothstep(.13,.02,abs(a-b));vec3 c=mix(vec3(.08,.30,.17),vec3(.30,.60,.34),k);c=mix(c,mix(vec3(.45,.78,.55),vec3(1.,.96,.68),k),uCalm);gl_FragColor=vec4(mix(c,murk(q/d),clamp(1.-exp(-pow(d/(uVis*1.3),1.5)),0.,1.)),1.);}` })); top.position.y = .5; scene.add(top);
  const mat = new THREE.ShaderMaterial({ uniforms: D, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying float vY;varying vec3 vW;void main(){vY=uv.y;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `precision highp float;varying float vY;varying vec3 vW;${COMMON}void main(){float d=length(vW-uEye);gl_FragColor=vec4(vec3(.62,.80,.40)*vY*vY*(.05+.24*uCalm)*smoothstep(4.,30.,d)*exp(-d/uVis*.7),1.);}` });
  for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(3 + random() * 3, 10 + random() * 8, 74, 9, 1, true), mat), a = i * 2.4, r = 30 + i * 11; m.position.set(cos(a) * r, -36, sin(a) * r - 40); m.rotation.set(.16, 0, .22); scene.add(m); }
}

const SNOW = 170, BITS = 150;
class Specks { // square flecks: drifting muck, and whatever just broke
  constructor(scene) { const n = SNOW + BITS, g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.l = new Float32Array(n); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); for (let i = 0; i < SNOW; i++) for (let k = 0; k < 3; k++) this.p[i * 3 + k] = (random() - .5) * 90; for (let i = SNOW; i < n; i++) this.p[i * 3 + 1] = -999; this.g = g; this.k = 0;
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: D, vertexColors: true, vertexShader: `varying vec3 vC;void main(){vC=color;vec4 v=viewMatrix*vec4(position,1.);gl_PointSize=clamp(70./-v.z,1.,4.);gl_Position=projectionMatrix*v;}`, fragmentShader: `precision highp float;varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}` })); this.m.frustumCulled = false; scene.add(this.m); this.C = new THREE.Color(); }
  burst(p, n, color, v = 9) { this.C.set(color); for (let i = 0; i < n; i++) { const j = SNOW + (this.k++ % BITS); for (let q = 0; q < 3; q++) this.v[j * 3 + q] = (random() - .5) * 2 * v; this.p[j * 3] = p.x; this.p[j * 3 + 1] = p.y; this.p[j * 3 + 2] = p.z; this.l[j] = 1 + random() * 1.2; this.c[j * 3] = this.C.r; this.c[j * 3 + 1] = this.C.g; this.c[j * 3 + 2] = this.C.b; } }
  step(dt, e, calm, t) { const w = 90; for (let i = 0; i < SNOW; i++) { const o = i * 3; this.p[o + 1] += dt * (calm > .5 ? .9 : -.8); this.p[o] += sin(t * .5 + i) * dt * .5; for (let q = 0; q < 3; q++) { const c = q ? q === 1 ? e.y : e.z : e.x; let d = this.p[o + q] - c; if (d > w / 2) this.p[o + q] -= w; else if (d < -w / 2) this.p[o + q] += w; } const k = i % 3 / 3; this.c[o] = lerp(.16 + k * .12, 1, calm); this.c[o + 1] = lerp(.34 + k * .16, .9, calm); this.c[o + 2] = lerp(.2, .5, calm); }
    for (let i = SNOW; i < SNOW + BITS; i++) { const o = i * 3; if (this.l[i] <= 0) { this.p[o + 1] = -999; continue; } this.l[i] -= dt; const f = exp(-dt * 1.8); for (let q = 0; q < 3; q++) { this.v[o + q] *= f; this.p[o + q] += this.v[o + q] * dt; } this.p[o + 1] += dt * 1.5; } this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true; }
}

export class Deep {
  constructor(renderer, say) { // say: {coach, toast, big, buzz, line, end, music()}
    this.r = renderer; this.say = say; this.on = false; this.scene = null; this.cam = new THREE.PerspectiveCamera(66, 1, .5, 900); this.block = 1; this.grade = 1; this.hurtA = 0;
    this.rt = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.qs = new THREE.Scene(); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: u(this.rt.texture), res: u(new THREE.Vector2(8, 8)), block: u(1), grade: u(1), hurt: u(0), dark: u(0), time: D.uTime, calm: D.uCalm }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 res;uniform float block,grade,hurt,dark,calm;uniform float time;${COMMON.split('\n').filter(l => l.startsWith('float bayer')).join('')}
      void main(){vec2 px=floor(v*res/block)*block+block*.5;vec2 p=px;if(hurt>.02)p.x+=floor(sin(floor(px.y/5.)*12.9+floor(time*24.)*7.)*7.*hurt);
        vec3 c=texture2D(t,p/res).rgb;if(hurt>.02)c.r=texture2D(t,(p+vec2(3.*hurt,0.))/res).r;
        float l=dot(c,vec3(.35,.5,.15));vec3 g=mix(vec3(.01,.05,.03),mix(vec3(.10,.36,.20),vec3(.75,.95,.62),smoothstep(.35,1.,l)),smoothstep(0.,.5,l));c=mix(c,g,grade);
        vec2 e=v-.5;c*=1.-dot(e,e)*(.95-.6*calm);c+=vec3(.55,.16,.03)*hurt*.55;
        float N=mix(12.,16.,calm);c=floor(max(c,0.)*N+.5+(bayer(floor(v*res/block))-.5)*.8)/N;gl_FragColor=vec4(c*(1.-dark),1.);}` });
    this.qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.post));
  }
  build() {
    const s = this.scene = new THREE.Scene(); seabed(s); ceiling(s); this.specks = new Specks(s);
    this.sub = new THREE.Group(); this.sub.rotation.order = 'YXZ'; this.subMat = deepMaterial({ alpha: .92 }); this.sub.add(new THREE.Mesh(subGeometry(), this.subMat)); this.prop = new THREE.Mesh(propGeometry(), this.subMat); this.prop.position.z = 4.7; this.sub.add(this.prop); s.add(this.sub);
    this.giants = [[0, 6, .3], [-84, -74, 1.4], [84, -74, -1.2]].map(([x, z, h]) => new Giant(s, x, z, h, true)); this.chorus = [[-70, 90, .5], [120, 40, -1], [-150, 0, 2], [10, -165, 0]].map(([x, z, h]) => new Giant(s, x, z, h, false));
    this.eels = []; for (const G of this.giants) [[0, 0], [1, 2.4], [0, 1]].forEach(([leg, off], i) => { const e = { G, leg, off, thigh: i === 2, tube: new Tube(22, EEL, 1.15), head: eelHead(EEL) }; e.head.scale.setScalar(1.6); s.add(e.tube.mesh, e.head); this.eels.push(e); G.eels.push(e); });
    this.hunters = [0, 1].map(() => { const e = { hunter: true, tube: new Tube(16, EEL, .85), head: eelHead(EEL), p: V(), v: V() }; e.head.scale.setScalar(1.2); s.add(e.tube.mesh, e.head); return e; });
    this.queen = { tube: new Tube(48, OLD, 4.4), head: eelHead(OLD), p: V(), dir: V(0, 1, 0) }; this.queen.head.scale.setScalar(5.6); s.add(this.queen.tube.mesh, this.queen.head);
    // three stone faces that lean down to look at you, once it is quiet
    const f = new Builder().add(ico(9, 1), STONE, { scale: [.95, 1.12, .9] }).add(box(13, 2.2, 4), DARK, { pos: [0, 3, -6.4] }).add(box(2.8, 6, 4), DARK, { pos: [0, -.6, -8.4] }).add(new THREE.TorusGeometry(3, .7, 5, 8, PI), '#4c3d5c', { pos: [0, -4, -8.2], rot: [0, 0, PI] }).add(cyl(7.4, 9, 2.2, 8), MOSS, { pos: [0, 8.6, 0] }); for (const q of [-1, 1]) f.add(ico(1.5, 1), '#fff3b0', { pos: [q * 3.8, .6, -7.6], glow: 1 }); const fg = f.geometry();
    this.faces = this.giants.map(() => { const m = new THREE.Mesh(fg, deepMaterial()); m.rotation.order = 'YXZ'; s.add(m); return m; });
  }
  enter() {
    if (!this.scene) this.build(); this.on = true; this.t = 0; this.act = 'sink'; this.at = 0; this.hull = HULL; this.safe = 0; this.freed = 0; this.shake = 0; this.cool = 0; this.regen = 0; this.pingT = 9; this.hit = 0; this.calm = 0; this.line = ''; this.tip = 0; this.landed = false; this.focus = null; this.reach = false; this.stay = false; this.dead = false;
    Object.assign(this, { x: 0, y: -7, z: 122, h: 0, v: 5, yaw: 0, vy: 0, pitch: 0, camYaw: 0 }); this.cp = null; for (const e of this.eels) Object.assign(e, { hp: FIRST_HP, full: FIRST_HP, near: 1e9, warm: 0, state: 'latched', fade: 0, zap: 0, flash: 0 }); for (const e of this.hunters) Object.assign(e, { hp: 0, state: 'gone', fade: 1, flash: 0 }); Object.assign(this.queen, { state: 'gone', hp: QUEEN_HP, flash: 0, fade: 0 }); this.queen.tube.mesh.visible = this.queen.head.visible = false; this.queen.tube.mesh.material.uniforms.uRust.value = 0; this.queen.tube.mesh.material.uniforms.uAlpha.value = .85;
    for (const G of [...this.giants, ...this.chorus]) { G.calm = 0; G.freed = false; } for (const f of this.faces) f.visible = false; this.resize();
  }
  resize() { const w = innerWidth, h = innerHeight, k = min(w, h) / 200, W = max(8, Math.round(w / k)), H = max(8, Math.round(h / k)); if (this.rt.width !== W || this.rt.height !== H) this.rt.setSize(W, H); this.post.uniforms.res.value.set(W, H); this.cam.aspect = w / h; }
  go(act) { this.act = act; this.at = 0; }
  get status() { return this.act === 'sink' ? '' : this.act === 'queen' || this.act === 'rise' ? 'The old one' : this.act === 'fight' ? `${this.freed} of 3 giants free` : ''; }

  get detail() { if (this.act === 'queen' || this.act === 'rise') { const n = Math.ceil(this.queen.hp / QUEEN_HP * 8); return '▮'.repeat(n) + '▯'.repeat(8 - n); } const G = this.act === 'fight' && this.focus?.G, n = G ? G.eels.filter(e => e.state === 'latched').length : 0; return n ? `${n} eel${n > 1 ? 's' : ''} left on this one` : ''; }

  // ---------- the pulse: it always works, and on the beat it bites twice as hard ----------
  pulse() {
    if (!this.on || this.cool > 0 || !['fight', 'queen'].includes(this.act)) return; const H = this.m.beat / 2, off = abs(H - Math.round(H)), good = off < .21, dmg = good ? 2 : 1; this.cool = .46; D.uPing.value.set(this.x, this.y, this.z, 0); this.pingT = 0; this.pingGood = good; this.say.music().ping(good); this.say.buzz(good ? 22 : 8); this.goods = good ? (this.goods || 0) + 1 : 0; const me = V(this.x, this.y, this.z); let near = [];
    for (const e of this.eels) if (e.state === 'latched') { let d = 1e9; for (let i = 0; i < e.tube.n; i += 3) d = min(d, me.distanceTo(e.tube.pts[i])); if (d < RANGE) near.push([d, e]); } near.sort((a, b) => a[0] - b[0]); near.forEach(([, e], i) => this.hurtEel(e, i ? dmg / 2 : dmg));
    for (const e of this.hunters) if (e.state === 'loose' && me.distanceTo(e.p) < RANGE * .9) { this.hurtEel(e, dmg); e.v.addScaledVector(V().subVectors(e.p, me).normalize(), 34); near.push([0, e]); }
    if (near.length && good) this.landed = true; const q = this.queen; if (this.act === 'queen' && q.state !== 'gone') { let d = me.distanceTo(q.p); for (let i = 0; i < q.tube.n; i += 3) d = min(d, me.distanceTo(q.tube.pts[i])); if (d < RANGE) { near.push([d, q]); q.hp -= dmg; q.flash = 1; this.specks.burst(q.tube.pts[6], 14, '#ffb45c', 16); if (q.hp <= 0) this.fall(); } }
    if (near.length) this.say.toast(good ? (this.goods > 2 ? `On the beat ×${this.goods}` : 'On the beat') : 'Off the beat, half as strong'); else this.say.toast('Too far. Get closer.');
  }
  hurtEel(e, d) { e.hp -= d; e.flash = 1; this.specks.burst(e.head.position, 8, '#c9ff9a', 10); if (e.hp > 0) return; e.state = 'dying'; e.fade = 0; this.specks.burst(e.head.position, 26, '#ff9a3c', 15); this.say.music().screech(); this.shake = max(this.shake, .35);
    if (e.hunter) return; const left = e.G.eels.filter(x => x.state === 'latched').length; if (!left) return this.free(e.G); const h = this.hunters.find(x => x.state === 'gone');
    if (!this.freed) { this.tip = 4; this.say.coach(left === 2 ? 'One eel off. Two more and this giant is free.' : 'One eel left on this giant.', 6); } // the first giant is for learning, so nothing chases you yet
    else if (h && left === 2) { this.release(h, e.head.position); if (!this.said4) { this.said4 = 1; this.say.coach('That one’s loose and coming for you. Pulse it too.', 5); } } }
  release(h, p) { h.state = 'loose'; h.hp = 4; h.fade = 0; h.p.copy(p); h.v.set(0, 8, 0); for (const q of h.tube.pts) q.copy(p); }
  free(G) { G.freed = true; this.freed++; for (const e of this.eels) if (e.state === 'latched' && e.hp === FIRST_HP && e.full === FIRST_HP) e.hp = e.full = EEL_HP; this.hull = HULL; this.say.big('Free'); this.say.music().toll(); this.say.buzz([40, 60, 80]); for (const L of G.legs) this.specks.burst(L.foot.getWorldPosition(V()), 24, '#fff3b0', 14); if (this.freed === 3) { this.go('rise'); } else this.say.coach(this.freed === 1 ? 'That one can rest. Two more to go.' : 'One more. Something big just moved.', 5); }
  fall() { this.queen.state = 'falling'; this.queen.hp = 0; this.go('hush'); this.say.music().screech(true); this.say.music().hush('waltz', 4.2); this.shake = 1; this.hull = HULL; this.say.buzz([80, 60, 160]); for (let i = 0; i < 40; i += 4) this.specks.burst(this.queen.tube.pts[i], 10, '#ff9a3c', 14); for (const e of this.hunters) if (e.state === 'loose') e.state = 'dying'; }
  ouch(n, from) { if (this.safe > 0 || !['fight', 'queen'].includes(this.act)) return; this.safe = 1.7; this.hull -= n; this.hit = 1; this.regen = 0; this.shake = .8; this.say.buzz(90); this.say.music().zap(); const a = V(this.x - from.x, this.y - from.y, this.z - from.z).normalize(); this.kx = a.x * 26; this.ky = a.y * 16; this.kz = a.z * 26; if (this.hull <= 0) { this.dead = 1.6; this.hull = 0; this.say.coach('Lights out', 2); } }

  step(dt, m, inp) {
    this.t += dt; this.at += dt; m.t = this.t; this.m = m; this.cool = max(0, this.cool - dt); this.safe = max(0, this.safe - dt); this.hit = damp(this.hit, 0, 3.4, dt); this.shake = max(0, this.shake - dt * .9); const A = this.act, M = this.say.music();
    // ---- the story ----
    if (A === 'sink') { if (this.at > 1.2 && !this.l1) { this.l1 = 1; this.say.coach('You can still hear the party from down here', 3.6); } if (this.at > 5.4 && this.l1 === 1) { this.l1 = 2; this.say.coach('There they are. Still dancing.', 3); }
      if (this.at > 9) { this.l1 = 0; this.go('fight'); this.reveal = 1; this.shake = .9; M.muffle(20000, .12); M.setSong('undertow', true); this.say.coach('That’s not dancing. The eels are shocking them.', 3.6); this.say.buzz([60, 40, 60, 40, 120]); } }
    else if (A === 'fight') { this.teach(); M.want = this.freed === 2 ? 3 : 1; }
    else if (A === 'rise') { M.want = 0; if (this.queen.state === 'gone' && this.at > 2) { this.say.coach('It’s coming from under the floor', 4); const q = this.queen; q.state = 'climb'; q.p.set(0, FLOOR - 40, -40); q.dir.set(0, 1, 0); q.tube.pts.forEach((p, i) => p.set(0, FLOOR - 40 - i * 3.4, -40)); q.tube.mesh.visible = q.head.visible = true; this.shake = 1; M.groan(); } if (this.at > 5.5) { this.go('queen'); this.say.big('The old one'); this.say.coach('Pulse any part of her you can reach', 6); M.want = 3; } }
    else if (A === 'queen') M.want = 3;
    else if (A === 'hush') { M.want = 1; if (this.at > 1.4 && !this.l2) { this.l2 = 1; this.say.coach('Quiet.', 2.4); } if (this.at > 4.4) this.post.uniforms.dark.value = 1; if (this.at > 5) { this.l2 = 0; this.go('waltz'); Object.assign(this, { x: 4, y: -40, z: 72, h: 0, camYaw: 0, yaw: 0, v: 0, vy: 0, kx: 0, ky: 0, kz: 0 }); this.cp = null; [[-22, -6], [26, -30], [-40, -84]].forEach(([x, z], i) => { const G = this.giants[i]; G.x = x; G.z = z; G.root.position.set(x, 0, z); }); this.say.coach('All they ever wanted was a slow dance', 6); } }
    else if (A === 'waltz' && this.at > 13 && !this.stay) { this.stay = true; this.say.end(); }
    this.calm = damp(this.calm, A === 'waltz' ? 1 : A === 'hush' ? .35 : 0, .55, dt); D.uCalm.value = this.calm; D.uVis.value = lerp(A === 'sink' ? 66 : 92, 185, this.calm); D.uTime.value = this.t; D.uBeat.value = m.beat; D.uPulse.value = m.pulse;
    if (this.dead) { this.dead -= dt; this.post.uniforms.dark.value = clamp(1.6 - this.dead); if (this.dead <= .1) { this.dead = false; Object.assign(this, { x: 0, y: -30, z: 110, h: 0, yaw: 0, hull: HULL, safe: 3, kx: 0, ky: 0, kz: 0 }); this.cp = null; if (this.queen.state === 'lunge') this.queen.state = 'circle'; this.tip = this.act === 'fight' && this.tip < 3 ? 1 : this.tip; this.say.coach('Patched up. Everything you did still counts.', 4); } } else this.post.uniforms.dark.value = damp(this.post.uniforms.dark.value, 0, 3, dt);
    // ---- the submarine ----
    this.aim(inp); const cut = A === 'sink', hold = A === 'rise' || (A === 'waltz' && this.stay !== 1), st = cut || hold || this.dead ? 0 : inp.held ? inp.steer : this.helpS, li = cut || hold || this.dead ? 0 : inp.held ? inp.lift : this.helpL, want = cut ? 6 : hold ? 0 : this.stay && !inp.held ? 2 : inp.held ? 17 : this.reach ? 1.5 : 7; this.v = damp(this.v, want, 1.6, dt); this.yaw = damp(this.yaw, st * 1.15, 3.2, dt); this.h = wrap(this.h + this.yaw * dt); this.vy = damp(this.vy, cut ? -3.6 : li * 13, 2.8, dt); this.pitch = damp(this.pitch, clamp(this.vy / 30, -.42, .42), 4, dt);
    const f = exp(-dt * 2.4); this.kx = (this.kx || 0) * f; this.ky = (this.ky || 0) * f; this.kz = (this.kz || 0) * f; this.x += (sin(this.h) * this.v + this.kx) * dt; this.z += (-cos(this.h) * this.v + this.kz) * dt; this.y = clamp(this.y + (this.vy + this.ky) * dt, FLOOR + 5, -5);
    const ax = this.x - CENTRE.x, az = this.z - CENTRE.z, ar = hypot(ax, az); if (ar > ARENA) { this.x -= ax / ar * (ar - ARENA) * min(1, dt * 3); this.z -= az / ar * (ar - ARENA) * min(1, dt * 3); const away = Math.atan2(-ax, az); this.h = wrap(this.h + clamp(wrap(away - this.h), -1, 1) * dt * 1.2); }
    if (!this.dead && this.hull < HULL && (this.regen += dt) > 11) { this.regen = 0; this.hull++; }
    // ---- giants ----
    const mode = A === 'sink' ? 'cheer' : A === 'hush' ? 'still' : A === 'waltz' ? 'waltz' : 'pain'; let boom = 0;
    for (const G of [...this.giants, ...this.chorus]) { const s = G.dance(dt, m, mode, !G.freed); const d = hypot(G.x - this.x, G.z - this.z); if (s && d < 90) boom = max(boom, .16 * (1 - d / 90)); const live = mode === 'pain' && !G.freed && d < 150; G.arc.visible = live && m.pulse > .35; if (G.arc.visible && (this.t * 20 | 0) !== G.sk) { G.sk = this.t * 20 | 0; G.spark(); }
      for (const L of G.legs) { this.push(L.hip.getWorldPosition(this.a ||= V()), L.knee.getWorldPosition(this.b ||= V()), 8.2); this.push(this.b, L.foot.getWorldPosition(this.c ||= V()), 7.4); } } this.shake = max(this.shake, boom);
    // ---- eels ----
    const me = V(this.x, this.y, this.z), dark = A === 'sink' ? 0 : 1;
    for (const e of this.eels) this.eel(e, dt, m, me, dark); for (const e of this.hunters) this.hunt(e, dt, m, me); this.stalk(dt, m, me);
    // ---- faces ----
    if (A === 'waltz' && this.at > 6.5) this.faces.forEach((q, i) => { const a = this.h + (i - 1) * .42, d = 58 + (i === 1 ? 12 : 0); if (!q.visible) { q.visible = true; q.position.set(this.x + sin(a) * d, 16, this.z - cos(a) * d); } q.position.y = damp(q.position.y, -14 - i % 2 * 5 + sin(m.beat / 3 * PI + i) * 1.6, .5, dt); const want = Math.atan2(-(this.x - q.position.x), -(this.z - q.position.z)); q.rotation.y = want; q.rotation.x = clamp(-(q.position.y - this.y) * .012, -.5, .2); q.rotation.z = .1 * sin(m.beat / 3 * PI + i); });
    // ---- drawing bits ----
    this.sub.position.copy(me); this.sub.rotation.set(this.pitch, -this.h, -this.yaw * .35 + sin(this.t * 1.3) * .03); this.prop.rotation.z += dt * (3 + this.v); this.subMat.uniforms.uGlow.value = this.safe > 0 ? (sin(this.t * 40) > 0 ? .45 : 0) : 0; const dir = V(sin(this.h) * cos(this.pitch), sin(this.pitch) - .08, -cos(this.h) * cos(this.pitch)).normalize(); D.uLampD.value.copy(dir); D.uLampP.value.copy(me).addScaledVector(dir, 3.5);
    this.pingT += dt; D.uPing.value.w = this.pingT * 75; D.uPingA.value = max(0, 1 - this.pingT / .62) * (this.pingGood ? 1 : .5); if (random() < dt * this.v * .35) this.specks.burst(V(this.x - sin(this.h) * 5, this.y + .3, this.z + cos(this.h) * 5), 1, '#8fd8a4', 1.4);
    this.camera(dt, me, m); this.specks.step(dt, this.cam.position, this.calm, this.t);
  }
  // Which eel you are after, whether the pulse would reach anything, and a gentle turn towards it when your thumb is off.
  aim(inp) {
    const me = V(this.x, this.y, this.z), q = this.queen, dist = (T, k = 0) => { let d = 1e9; for (let i = k; i < T.n; i += 3) d = min(d, me.distanceTo(T.pts[i])); return d; }; this.reach = false; this.helpS = this.helpL = 0; let best = null, bd = 1e9;
    if (this.act === 'fight') {
      let G = null; for (const X of this.giants) if (!X.freed) { const d = hypot(X.x - this.x, X.z - this.z) - (this.focus?.G === X ? 14 : 0); if (d < bd) { bd = d; G = X; } } bd = 1e9; // stay with one giant rather than flicker between two
      for (const e of this.eels) { e.near = 1e9; if (e.state !== 'latched') continue; e.near = dist(e.tube); if (e.near < RANGE) this.reach = true; const d = e.near - (this.focus === e ? 5 : 0); if (e.G === G && d < bd) { bd = d; best = e; } }
    } else if (this.act === 'queen' && q.state !== 'gone') this.reach = min(me.distanceTo(q.p), dist(q.tube)) < RANGE;
    for (const e of this.hunters) if (e.state === 'loose' && me.distanceTo(e.p) < RANGE * .9) this.reach = true;
    this.focus = best; if (!best || inp.held || best.near > 70) return; const p = best.tube.pts[10], a = wrap(Math.atan2(p.x - this.x, -(p.z - this.z)) - this.h); this.helpS = clamp(a * .9, -.6, .6); this.helpL = clamp((p.y - this.y) / 16, -.6, .6);
  }
  tags() { // squares for the HUD to draw
    const T = [], me = V(this.x, this.y, this.z), q = this.queen;
    if (this.act === 'fight' && this.focus) for (const e of this.focus.G.eels) if (e.state === 'latched') T.push({ p: e.tube.pts[10], left: Math.ceil(e.hp / 2), full: e.full / 2, reach: e.near < RANGE, hot: e.warm > 0 && e.near < 18, warn: 'Back off' });
    if (['fight', 'queen'].includes(this.act)) for (const e of this.hunters) if (e.state === 'loose') T.push({ p: e.p, left: Math.ceil(e.hp / 2), full: 2, reach: me.distanceTo(e.p) < RANGE * .9, hot: false });
    if (this.act === 'queen' && q.state !== 'gone') { let p = q.p, d = me.distanceTo(p); for (let i = 0; i < q.tube.n; i += 6) { const k = me.distanceTo(q.tube.pts[i]); if (k < d - 4) { d = k; p = q.tube.pts[i]; } } T.push({ p, left: 0, full: 0, reach: d < RANGE, hot: q.state === 'aim' || q.state === 'lunge', warn: 'Swing aside' }); }
    return T;
  }
  // One thing at a time, and each line stays until you have done it.
  teach() {
    if (this.reveal) { if (this.landed || this.tip > 3) { this.reveal = 0; this.tip = max(this.tip, 3); } else if (this.at > 3.6) { this.reveal = 0; this.landed = false; if (this.reach) { this.tip = 2; this.say.coach('Knock off all three eels to free this giant. Tap Pulse as the squares meet.'); } else { this.tip = 1; this.say.coach('Knock off all three eels to free a giant. Steer to a marked one.'); } } return; }
    if (this.dead) return; const e = this.focus;
    if (this.tip === 1 && this.reach) { this.tip = 2; this.landed = false; this.say.coach('Close enough. Tap Pulse as the squares meet.'); }
    else if (this.tip === 2 && this.landed) { this.tip = 3; this.say.coach('That hurt it. Again, until it lets go.', 6); }
    if (this.tip > 2 && !this.said2 && e && e.warm > 0 && e.near < 18) { this.said2 = 1; this.say.coach('It’s about to shock. Back off, then go again.', 4); }
  }
  push(a, b, R) { const ab = V().subVectors(b, a), me = V(this.x, this.y, this.z), k = clamp(V().subVectors(me, a).dot(ab) / ab.lengthSq()), p = a.clone().addScaledVector(ab, k), d = V().subVectors(me, p), L = d.length(); if (L < R && L > .01) { d.multiplyScalar((R - L) / L); this.x += d.x; this.z += d.z; this.y = clamp(this.y + d.y, FLOOR + 5, -5); } }
  face(e, dir, open) { const h = e.head; h.up.set(0, 1, 0); h.lookAt(V().copy(h.position).sub(dir)); h.userData.jaw.rotation.x = -open; const g = h.userData.mat.uniforms.uGlow; g.value = e.flash * .8; e.tube.mesh.material.uniforms.uGlow.value = (e.heat || 0) + e.flash * .8; }
  eel(e, dt, m, me, awake) {
    const vis = e.state !== 'gone'; e.tube.mesh.visible = e.head.visible = vis; if (!vis) return; e.flash = damp(e.flash, 0, 7, dt); const T = e.tube, P = e.G.legs[e.leg], bone = e.thigh ? P.hip : P.knee;
    if (e.state === 'latched') {
      const sq = 1 + .10 * m.pulse * awake; T.pts.forEach((p, i) => { const k = i / (T.n - 1), a = e.off + k * TAU * 1.9 + this.t * .25, r = (e.thigh ? 7.0 : 6.0) * sq + k * k * 5 * (.6 + .4 * sin(this.t * 3 + e.off)), y = (e.thigh ? -7 : -21) + k * 15; p.set(cos(a) * r, y, sin(a) * r); bone.localToWorld(p); }); e.head.position.copy(T.pts[0]);
      // every eight beats it gathers itself, then lets go of a shock
      const c = ((m.beat + e.off * 3 + this.eels.indexOf(e) * 2) % 8 + 8) % 8, warm = awake && c > 5.6 ? (c - 5.6) / 2.4 : 0; e.warm = warm; e.heat = awake * (.05 + .3 * m.pulse) * .6 + warm * .75; if (awake && e.lastC > 6 && c < 2) { let d = 1e9; for (let i = 0; i < T.n; i += 3) d = min(d, me.distanceTo(T.pts[i])); if (d < 13) { this.ouch(1, T.pts[8]); } this.specks.burst(T.pts[8], 7, '#e8ffd0', 12); } e.lastC = c;
      this.face(e, V().subVectors(T.pts[0], T.pts[1]).normalize(), .2 + .5 * m.pulse * awake);
    } else { e.fade += dt * .7; const U = T.mesh.material.uniforms.uAlpha; U.value = .78 * (1 - e.fade); e.head.userData.mat.uniforms.uAlpha.value = 1 - e.fade * 1.4; T.pts.forEach((p, i) => { p.y -= dt * (3 + i * .35); p.x += sin(this.t * 9 + i) * dt * 5; p.z += cos(this.t * 8 + i) * dt * 5; }); e.head.position.copy(T.pts[0]); if (e.fade >= 1) { e.state = 'gone'; U.value = .78; e.head.userData.mat.uniforms.uAlpha.value = 1; } }
    T.draw();
  }
  hunt(e, dt, m, me) {
    if (e.state !== 'loose') return this.eelGone(e, dt, m); e.tube.mesh.visible = e.head.visible = true; e.flash = damp(e.flash, 0, 7, dt); e.heat = .1 + .2 * m.pulse; const to = V().subVectors(me, e.p), d = to.length(); to.normalize(); to.x += cos(this.t * 2.2 + e.hp) * .5; to.y += sin(this.t * 2.9) * .3; if (this.safe > 0) to.multiplyScalar(-.6); e.v.lerp(to.multiplyScalar(12.5), 1 - exp(-dt * 1.7)); e.p.addScaledVector(e.v, dt); e.p.y = clamp(e.p.y, FLOOR + 3, -4); if (d < 4.6) this.ouch(1, e.p);
    e.tube.pts[0].copy(e.p); e.tube.follow(1.25); e.head.position.copy(e.p); this.face(e, V().copy(e.v).normalize(), d < 20 ? .8 : .3); e.tube.draw();
  }
  eelGone(e, dt, m) { if (e.state === 'gone') { e.tube.mesh.visible = e.head.visible = false; return; } e.fade += dt * .8; e.tube.pts.forEach(p => { p.y -= dt * 5; }); e.head.position.copy(e.tube.pts[0]); e.tube.mesh.material.uniforms.uAlpha.value = .78 * (1 - e.fade); e.tube.draw(); if (e.fade >= 1) { e.state = 'gone'; e.tube.mesh.material.uniforms.uAlpha.value = .78; } }
  stalk(dt, m, me) { // the old one: circles the giants, then opens her mouth and comes at you
    const q = this.queen; if (q.state === 'gone') return; q.flash = damp(q.flash, 0, 6, dt); const T = q.tube, want = V(); let sp = 27, turn = 1.5, open = .25; q.st = (q.st || 0) + dt; q.heat = .06 + .16 * m.pulse;
    if (q.state === 'falling') { q.fade += dt; const U = T.mesh.material.uniforms; U.uRust.value = clamp(q.fade * .8) * 2; T.pts.forEach((p, i) => { p.y = max(FLOOR + 1.5, p.y - dt * (4 + q.fade * 5 + (i * 7 % 5))); }); q.p.copy(T.pts[0]); q.head.position.copy(q.p); q.heat = 0; U.uAlpha.value = .85 * clamp(1.8 - q.fade * .3); q.head.userData.mat.uniforms.uAlpha.value = clamp(1.8 - q.fade * .3); q.head.userData.mat.uniforms.uRust.value = 2; this.face(q, q.dir, .9); T.draw(); if (q.fade > 6) { q.state = 'gone'; T.mesh.visible = q.head.visible = false; q.head.userData.mat.uniforms.uAlpha.value = 1; q.head.userData.mat.uniforms.uRust.value = 0; } return; }
    if (q.state === 'climb') { want.set(0, 1, 0); sp = 24; if (q.p.y > -24) { q.state = 'circle'; q.st = 0; } }
    else if (q.state === 'circle') { const a = Math.atan2(q.p.x - CENTRE.x, q.p.z - CENTRE.z) + .55, R = 56; want.set(CENTRE.x + sin(a) * R, -34 + 15 * sin(this.t * .5), CENTRE.z + cos(a) * R).sub(q.p).normalize(); if (q.st > 7.5 && this.act === 'queen' && !this.dead) { q.state = 'aim'; q.st = 0; this.say.music().groan(); if (!this.said3) { this.said3 = 1; this.say.coach('Mouth open means she’s coming. Swing aside and pulse.', 5); } } }
    else if (q.state === 'aim') { want.subVectors(me, q.p).normalize(); sp = 9; turn = 2.6; open = 1.1; q.heat = .25 + .5 * abs(sin(this.t * 14)); if (q.st > 1.9) { q.state = 'lunge'; q.st = 0; } }
    else { want.subVectors(me, q.p).normalize(); sp = 45; turn = q.st < .8 ? .9 : .15; open = 1.2; q.heat = .3; if (q.st > 2.6) { q.state = 'circle'; q.st = 0; } }
    q.sp = damp(q.sp || 20, sp, 2.5, dt); q.dir.lerp(want, 1 - exp(-dt * turn)).normalize(); q.p.addScaledVector(q.dir, q.sp * dt); if (q.state !== 'climb') q.p.y = clamp(q.p.y, FLOOR + 8, -8); T.pts[0].copy(q.p); T.follow(3.3); if (q.state !== 'climb') T.pts.forEach((p, i) => { if (i) p.y += sin(this.t * 3 - i * .4) * dt * 3; }); q.head.position.copy(q.p); this.face(q, q.dir, open); T.draw();
    if (this.act === 'queen') { if (me.distanceTo(q.p) < 9.5) this.ouch(2, q.p); else for (let i = 3; i < T.n - 8; i += 2) if (me.distanceTo(T.pts[i]) < 6) { this.ouch(1, T.pts[i]); break; } }
  }
  camera(dt, me, m) {
    const port = this.cam.aspect < 1, end = this.act === 'waltz' ? this.calm : 0, dist = (port ? 25 : 18) + end * 5; this.camYaw += wrap(this.h - this.camYaw) * (1 - exp(-dt * 2.4)); const cy = this.camYaw, want = V(me.x - sin(cy) * dist, clamp(me.y + (port ? 6 : 4.4) - this.pitch * 9 - end * 3, FLOOR + 3, -2.5), me.z + cos(cy) * dist); if (!this.cp) this.cp = want.clone(); this.cp.x = want.x; this.cp.z = want.z; this.cp.y = damp(this.cp.y, want.y, 5, dt);
    const s = this.shake * .55; this.cam.position.copy(this.cp).add(V(sin(this.t * 51) * s, cos(this.t * 43) * s, 0)); const L = V(me.x + sin(cy) * 14, me.y + 2.5 + this.pitch * 12 + end * 9, me.z - cos(cy) * 14), A = this.act, q = this.queen;
    if (A === 'rise') { const b = Math.atan2(me.x - CENTRE.x, me.z - CENTRE.z) + .4, p = V(CENTRE.x + sin(b) * (port ? 74 : 58), -46, CENTRE.z + cos(b) * (port ? 74 : 58)); if (this.at < .1 || !this.sp) this.sp = this.cam.position.clone(); this.sp.lerp(p, 1 - exp(-dt * 2)); this.cam.position.copy(this.sp).add(V(sin(this.t * 51) * s, cos(this.t * 43) * s, 0)); L.lerp(V(CENTRE.x, max(FLOOR + 6, min(-34, q.state === 'gone' ? FLOOR + 6 : q.p.y - 8)), CENTRE.z), clamp(this.at * .9)); }
    else if (A === 'hush') L.lerp(q.tube.pts[9], clamp(this.at * 1.2) * .85); else this.sp = null; // the camera leaves you for a moment to look at her
    this.cam.lookAt(L); this.cam.rotateZ(-this.yaw * .07); this.cam.fov = (port ? 72 : 56) + 2.5 * m.pulse * (1 - this.calm) * (this.act === 'sink' ? 0 : 1); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); D.uEye.value.copy(this.cam.position);
  }
  // Draws any scene through the coarse pixels; the dive uses it to break the bright world up first.
  render(scene = this.scene, cam = this.cam, block = 1, grade = 0) { const r = this.r, U = this.post.uniforms; U.block.value = block; U.grade.value = grade; U.hurt.value = this.on ? this.hit : 0; r.setRenderTarget(this.rt); r.render(scene, cam); r.setRenderTarget(null); r.render(this.qs, this.qc); }
  target() { // where the marker should point
    return this.act === 'queen' ? this.queen.p : this.act === 'fight' && this.focus ? this.focus.tube.pts[10] : null;
  }
}
