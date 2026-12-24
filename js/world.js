// Everything out on the water that is not your boat. The sea is a loop: sail far enough in any
// direction and you come back round. Objects keep absolute positions and are drawn relative to the boat.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, flatMaterial, glowSprite, glowTexture } from './scenery.js';
import { U } from './palettes.js';
import { height } from './waves.js';
import { clamp, wrap, strip, polar, boomAngle, bestTrim } from './boat.js';

const { sin, cos, PI, floor, abs, min, max, hypot } = Math;
export const LOOP = 2600;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const loopDelta = d => { d = ((d + LOOP / 2) % LOOP + LOOP) % LOOP; return d - LOOP / 2; };

const ROCK = ['#c47a72', '#a9617a', '#d8958a'], GRASS = ['#7fd6a0', '#5fc3a4', '#a6dd86'], SAND = '#ffe2ae';
const cyl = (a, b, h, n) => new THREE.CylinderGeometry(a, b, h, n), cone = (r, h, n) => new THREE.ConeGeometry(r, h, n), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d);

function mound(b, R, x, z, r, h, tiers, n) { // stepped mesa with a grass cap on each step
  let y = -5, rr = r; const rot = R() * 6;
  b.add(cyl(r * 1.16, r * 1.4, 5.8, n), SAND, { pos: [x, -2.2, z], rot: [0, rot, 0] });
  for (let i = 0; i < tiers; i++) { const hh = h / tiers * (.8 + R() * .5), top = rr * (.72 + R() * .1), y0 = i ? y : 0;
    b.add(cyl(top, rr, hh + 1, n), ROCK[(i + floor(R() * 3)) % 3], { pos: [x, y0 + hh / 2 - .5, z], rot: [0, rot + i * .4, 0] });
    b.add(cyl(top * 1.05, top * 1.1, .7, n), GRASS[i % 3], { pos: [x, y0 + hh, z], rot: [0, rot + i * .4, 0], sway: .25 }); y = y0 + hh; rr = top * .74; }
  return { x, z, y: y + .35, r: rr * 1.2 };
}
const pine = (b, x, y, z, s, c = '#3fa58a') => { b.add(cyl(.18 * s, .25 * s, 1.6 * s, 5), '#7a4a4a', { pos: [x, y + .7 * s, z] }); for (let i = 0; i < 3; i++) b.add(cone((1.5 - i * .38) * s, 1.9 * s, 7), i === 1 ? '#57bd97' : c, { pos: [x, y + (1.8 + i * 1.05) * s, z], sway: 1 }); };
const palm = (b, R, x, y, z, s) => { const a = R() * 6; for (let i = 0; i < 5; i++) b.add(cyl(.16 * s, .22 * s, 1.35 * s, 5), '#a56a4e', { pos: [x + cos(a) * i * i * .07 * s, y + (.6 + i * 1.2) * s, z + sin(a) * i * i * .07 * s], rot: [sin(a) * .1 * i, 0, -cos(a) * .1 * i], sway: .5 });
  const tx = x + cos(a) * 1.4 * s, tz = z + sin(a) * 1.4 * s; for (let i = 0; i < 7; i++) { const q = i / 7 * PI * 2; b.add(cone(.5 * s, 3.1 * s, 3), i % 2 ? '#4fc28c' : '#7fdc93', { pos: [tx + cos(q) * 1.35 * s, y + 6.1 * s, tz + sin(q) * 1.35 * s], rot: [sin(q) * 1.95, 0, -cos(q) * 1.95], scale: [1, 1, .35], sway: 1 }); } };
const roundTree = (b, x, y, z, s, c) => { b.add(cyl(.14 * s, .2 * s, 2 * s, 5), '#7a4a4a', { pos: [x, y + 1 * s, z] }); b.add(ico(1.25 * s, 1), c, { pos: [x, y + 2.7 * s, z], sway: 1 }); };
const house = (b, x, y, z, s, a, c = '#fff1dc', roof = '#ff7b6b') => { b.add(box(2 * s, 1.5 * s, 1.6 * s), c, { pos: [x, y + .75 * s, z], rot: [0, a, 0] }); b.add(cone(1.75 * s, 1.2 * s, 4), roof, { pos: [x, y + 2.05 * s, z], rot: [0, a + PI / 4, 0] }); b.add(box(.5 * s, .55 * s, 1.68 * s), '#ffd98a', { pos: [x, y + .75 * s, z], rot: [0, a, 0], glow: 1 }); };

const KINDS = {
  lighthouse(b, R, g) { const m = mound(b, R, 0, 0, 24, 13, 3, 9); mound(b, R, 24, 10, 12, 5, 2, 7); for (let i = 0; i < 9; i++) { const a = R() * 6.3; pine(b, cos(a) * 15, 4.5, sin(a) * 15, 1 + R() * .7); }
    for (let i = 0; i < 5; i++) b.add(cyl(2 - i * .22, 2.2 - i * .22, 3.4, 10), i % 2 ? '#ff6f61' : '#fff4e4', { pos: [m.x, m.y + 1.7 + i * 3.4, m.z] });
    b.add(cyl(1.7, 1.7, .4, 10), '#fff4e4', { pos: [0, m.y + 17.2, 0] }).add(cyl(.9, .9, 1.8, 8), '#ffe9a8', { pos: [0, m.y + 18.2, 0], glow: 1 }).add(cone(1.5, 1.6, 8), '#ff6f61', { pos: [0, m.y + 19.9, 0] });
    const s = glowSprite('#ffe9a8', 16, .8); s.position.set(0, m.y + 18.2, 0); g.add(s);
    const beam = new THREE.Mesh(cone(5.5, 62, 12, 1).translate(0, -31, 0).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.copy(s.position); g.add(beam); g.userData.tick = (m2) => { beam.rotation.y = m2.beat * PI / 4; }; return 36; },
  palms(b, R) { mound(b, R, 0, 0, 20, 4, 2, 10); mound(b, R, -20, 8, 11, 3, 1, 8); for (let i = 0; i < 9; i++) { const a = R() * 6.3, r = 4 + R() * 10; palm(b, R, cos(a) * r, 3, sin(a) * r, .9 + R() * .6); } house(b, 5, 3.6, 5, 1.2, .5, '#fff1dc', '#5cc9c0'); house(b, -7, 3.6, 2, 1, 1.4, '#ffe2c9', '#ff9d6b'); return 30; },
  arch(b, R) { for (const s of [-1, 1]) { mound(b, R, s * 17, 0, 9, 9, 2, 7); b.add(cyl(4.6, 6.5, 22, 7), ROCK[1], { pos: [s * 15, 15, 0], rot: [0, 0, s * .16] }); }
    b.add(new THREE.TorusGeometry(13.5, 4.2, 6, 10, PI), ROCK[0], { pos: [0, 24, 0] }).add(cyl(12, 13, 1.4, 9), GRASS[0], { pos: [0, 41.3, 0], scale: [1, 1, .4], sway: .3 }); for (let i = 0; i < 5; i++) roundTree(b, -8 + i * 4, 41.6, (R() - .5) * 3, 1.2 + R() * .6, ['#ff9ec4', '#ffc4a8', '#ff86ac'][i % 3]); return 0; },
  crystals(b, R) { mound(b, R, 0, 0, 19, 5, 2, 8); for (let i = 0; i < 15; i++) { const a = R() * 6.3, r = R() * 11, h = 5 + R() * 17 * (1 - r / 14); b.add(cyl(.2, .9 + R() * 1.3, h, 5), ['#8ff5ff', '#c9a6ff', '#ff9ee0'][i % 3], { pos: [cos(a) * r, 4 + h / 2, sin(a) * r], rot: [(R() - .5) * .6, R(), (R() - .5) * .6], glow: .55, sway: .5 }); } return 27; },
  windmills(b, R, g) { const sails = []; mound(b, R, 0, 0, 25, 9, 3, 10); mound(b, R, 26, -8, 13, 5, 2, 8);
    for (const [x, y, z, s] of [[-8, 6.3, 9, 1], [26, 5, -8, .85], [2, 9, -2, 1.25]]) { b.add(cyl(1.5 * s, 2.3 * s, 8 * s, 8), '#fff1dc', { pos: [x, y + 4 * s, z] }).add(cone(1.9 * s, 2 * s, 8), '#5b8bd6', { pos: [x, y + 9 * s, z] });
      const w = new Builder(); for (let i = 0; i < 4; i++) w.add(box(.95 * s, 5 * s, .12), i % 2 ? '#ffd98a' : '#fff6e8', { pos: [cos(i * PI / 2) * 2.9 * s, sin(i * PI / 2) * 2.9 * s, 0], rot: [0, 0, i * PI / 2 - PI / 2] }); const r = new THREE.Mesh(w.geometry(), flatMaterial({ double: true })); r.position.set(x, y + 8 * s, z + 2 * s); g.add(r); sails.push(r); }
    for (let i = 0; i < 8; i++) { const a = R() * 6.3; roundTree(b, cos(a) * 17, 3.4, sin(a) * 17, 1 + R() * .6, GRASS[i % 3]); } house(b, 10, 6.3, 8, 1.3, .4); g.userData.tick = m => sails.forEach((r, i) => { r.rotation.z = m.beat * PI / 4 * (i % 2 ? 1 : -1); }); return 38; },
  mushrooms(b, R) { mound(b, R, 0, 0, 20, 6, 2, 9); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3 + i * 1.35, h = 15 - i * 1.15 + R() * 2; const x = cos(a) * r, z = sin(a) * r; b.add(cyl(.5, .95, h, 7), '#fff0e2', { pos: [x, 4 + h / 2, z], sway: .5 }).add(new THREE.SphereGeometry(3.4 - i * .16, 10, 5, 0, PI * 2, 0, PI / 2), ['#ff7aa8', '#b07bff', '#4fd6d0'][i % 3], { pos: [x, 4 + h, z], scale: [1, .72, 1], sway: .5 }).add(cyl(2.9 - i * .14, 1.2, .5, 10), '#ffe9b0', { pos: [x, 3.8 + h, z], glow: .8, sway: .5 }); } return 27; },
  temple(b, R) { const m = mound(b, R, 0, 0, 23, 10, 3, 8); for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; b.add(cyl(.6, .7, 7, 7), '#fff1dc', { pos: [cos(a) * 5.6, m.y + 3.5, sin(a) * 5.6] }); } b.add(cyl(6.9, 6.9, .8, 8), '#fff1dc', { pos: [0, m.y + 7.3, 0] }).add(cone(7.2, 3.6, 8), '#ff9d7a', { pos: [0, m.y + 9.5, 0] }).add(ico(1.6, 1), '#ffe9a8', { pos: [0, m.y + 2.8, 0], glow: 1 }); for (let i = 0; i < 9; i++) { const a = R() * 6.3; roundTree(b, cos(a) * 15, 4.2, sin(a) * 15, 1.1 + R() * .7, ['#ff9ec4', '#ffc4a8'][i % 2]); } return 32; },
  spires(b, R) { for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? 8 + R() * 16 : 0, h = i ? 14 + R() * 18 : 44; mound(b, R, cos(a) * r, sin(a) * r, i ? 5 : 9, h, i ? 3 : 5, 7); } pine(b, 0, 44, 0, 1.5); return 26; },
};
const PLAN = ['lighthouse', 'palms', 'arch', 'mushrooms', 'temple', 'windmills', 'crystals', 'spires', 'arch', 'palms', 'windmills', 'mushrooms', 'spires', 'lighthouse', 'temple', 'crystals'];

const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

export class World {
  constructor(scene) {
    this.scene = scene; this.islands = []; this.beacons = []; this.gates = []; this.lights = []; this.rivals = [];
    const R = rng(7), mat = flatMaterial();
    PLAN.forEach((kind, i) => {
      const g = new THREE.Group(), b = new Builder(), r = KINDS[kind](b, rng(100 + i * 17), g); g.add(new THREE.Mesh(b.geometry(), mat));
      const scale = .9 + R() * .55, home = this.homeSpot(i, R); g.scale.setScalar(scale); g.rotation.y = kind === 'arch' ? .32 + PI * .0 : R() * 6; scene.add(g);
      if (r) { const f = new THREE.Mesh(new THREE.RingGeometry(r * .92, r * 1.12, 26).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .32, depthWrite: false })); f.position.y = .5; g.add(f); g.userData.foam = f; }
      this.islands.push({ g, kind, x: home[0], z: home[1], home, r: r * scale });
    });
    // glow halos: one draw call for every light on the water
    const N = this.GN = 220, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(N * 4), 4));
    this.glow = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { tex: { value: glowTexture() }, uPx: this.px = { value: 900 } }, ...additive,
      vertexShader: 'attribute vec4 aC;varying vec3 vC;uniform float uPx;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vC=aC.rgb;gl_Position=projectionMatrix*p;gl_PointSize=min(uPx*.11,aC.a*uPx/max(1.,-p.z));}',
      fragmentShader: 'uniform sampler2D tex;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(tex,gl_PointCoord).r,1.);}' })); this.glow.frustumCulled = false; scene.add(this.glow);
    this.orbs = new THREE.InstancedMesh(new Builder().add(ico(.42, 1), '#fff6d8', { glow: 1 }).geometry(), flatMaterial(), 140); this.orbs.frustumCulled = false; scene.add(this.orbs);
    // wind you can see
    const wn = 46, sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); sg.setIndex([0, 1, 2, 1, 3, 2]); const seeds = new Float32Array(wn * 4); for (let i = 0; i < wn * 4; i++) seeds[i] = R(); sg.setAttribute('aS', new THREE.InstancedBufferAttribute(seeds, 4)); sg.instanceCount = wn;
    this.wu = { uOff: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(0, 1) }, uLen: { value: 9 }, uT: U.uTime, col: U.c_foam };
    this.streaks = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: this.wu, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aS;uniform vec2 uOff,uDir;uniform float uLen,uT;varying float vA;varying vec2 vU;
        void main(){vec2 B=vec2(150.);vec2 q=mod(aS.xy*B+uOff,B)-B*.5;float life=fract(aS.w+uT*.22);float x=position.x*uLen*(.6+aS.z);
        vec2 s=vec2(-uDir.y,uDir.x);float bend=sin(position.x*3.+aS.w*6.+uT*1.5)*.5;vec2 p=q+uDir*x+s*bend;
        vec3 w=vec3(p.x,2.6+aS.z*9.+sin(x*.4+uT)*.35+position.y*.045,p.y);vA=sin(life*3.1416)*smoothstep(74.,45.,length(q))*smoothstep(5.,13.,length(q));vU=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform vec3 col;varying float vA;varying vec2 vU;void main(){gl_FragColor=vec4(col,vA*.6*sin(vU.x*3.1416));}` })); this.streaks.frustumCulled = false; scene.add(this.streaks);
    // compass painted on the water: chevrons blow in from the wind, the fan is where no boat can point
    this.ru = { uW: { value: 0 }, uB: U.uBeat, uE: { value: 0 }, col: U.c_foam, acc: U.c_accent };
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-PI / 2), new THREE.ShaderMaterial({ uniforms: this.ru, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v;void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float uW,uB,uE;uniform vec3 col,acc;void main(){float r=length(v),a=atan(v.x,-v.y)-uW;a=mod(a+3.14159,6.28318)-3.14159;
        float ln=smoothstep(.09,.03,abs(r-7.))*.75;float ng=smoothstep(.66,.64,abs(a))*smoothstep(7.,6.9,r)*smoothstep(3.,7.,r)*.34;
        vec2 q=vec2(sin(a),cos(a))*r;float y=q.y+abs(q.x)*.7-7.9;float ch=0.;for(int i=0;i<3;i++){float o=2.2-fract(uB*.5+float(i)/3.)*2.2;ch+=smoothstep(.22,.12,abs(y-o))*smoothstep(1.25,1.15,abs(q.x))*(1.-abs(o-1.1)/1.1);}
        float k=max(max(ln,ng),ch);gl_FragColor=vec4(mix(col,acc,ch*.8),k*uE);}` })); this.ring.renderOrder = 1; scene.add(this.ring);
    // wake
    this.WN = 46; this.wakePts = []; this.wakeT = 0; this.wake = [strip(this.WN, '#ffffff', .55), strip(this.WN, '#ffffff', .55), strip(this.WN, '#ffffff', .16)]; this.wake.forEach(w => { w.material.depthWrite = false; w.renderOrder = 0; scene.add(w); });
    // spray
    this.spray = Array.from({ length: 130 }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); this.sprayMesh = new THREE.InstancedMesh(ico(.12, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 130); this.sprayMesh.frustumCulled = false; scene.add(this.sprayMesh);
    // birds, dolphins, balloons
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.7, -2.2, 0, .5, 0, 0, .5, 0, 0, -.7, 0, 0, .5, 2.2, 0, .5], 3));
    this.birds = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `uniform float uBeat;varying vec3 vW;void main(){vec3 p=position;float o=instanceMatrix[3][0]*.21;p.y=abs(p.x)*.55*sin(uBeat*3.14159*2.+o);vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `precision highp float;varying vec3 vW;uniform vec3 c_foam,c_shade;void main(){gl_FragColor=vec4(mix(c_shade,c_foam,.72),1.);}` }), 18); this.birds.frustumCulled = false; scene.add(this.birds);
    const dg = new Builder(); dg.add(new THREE.SphereGeometry(1, 10, 7), '#7f9be0', { scale: [.42, .46, 1.5], flat: false }).add(new THREE.SphereGeometry(1, 8, 6), '#fff0ea', { pos: [0, -.12, -.1], scale: [.36, .4, 1.25], flat: false }).add(cone(.16, .8, 6), '#7f9be0', { pos: [0, 0, -1.65], rot: [-PI / 2, 0, 0] }).add(cone(.3, .7, 3), '#6884cf', { pos: [0, .55, .15], rot: [.5, 0, 0], scale: [.35, 1, 1] }).add(box(1.3, .08, .45), '#6884cf', { pos: [0, 0, 1.6] });
    this.dolphins = [0, 1, 2, 3].map(i => { const d = new THREE.Mesh(dg.geometry(), flatMaterial()); d.visible = false; scene.add(d); return { d, i, on: false }; });
    this.balloons = Array.from({ length: 9 }, (_, i) => { const b = new Builder(), c = [['#ff8b6b', '#fff0d8'], ['#6fd0d8', '#fff0d8'], ['#ff8fc7', '#ffe08a'], ['#a98bff', '#fff0d8']][i % 4]; for (let k = 0; k < 10; k++) b.add(new THREE.SphereGeometry(6, 2, 9, k / 10 * PI * 2, PI / 5), c[k % 2], { scale: [1, 1.12, 1], flat: false }); b.add(cone(3.4, 4.6, 10, 1), c[0], { pos: [0, -6.5, 0], rot: [PI, 0, 0] }).add(box(1.9, 1.5, 1.9), '#a86a48', { pos: [0, -11, 0] }).add(ico(.7), '#ffd98a', { pos: [0, -9.2, 0], glow: 1 }); const g = new THREE.Mesh(b.geometry(), flatMaterial({ double: true })); scene.add(g); return { g, x: (R() - .5) * LOOP, z: (R() - .5) * LOOP, y: 42 + R() * 55, k: i }; });
    this.whale = this.makeWhale(); this.gateGeo = this.makeGate();
    this.m4 = new THREE.Matrix4(); this.o = new THREE.Object3D(); this.trailT = 2; this.R = R;
  }
  homeSpot(i, R) { // jittered golden-angle spiral, clear of the start
    const a = i * 2.399 + .95, r = 190 + 820 * Math.sqrt(i / PLAN.length) + R() * 60; return [sin(a) * r, -cos(a) * r];
  }
  goHome() { for (const s of this.islands) [s.x, s.z] = s.home; }
  // Challenges get open water with the islands gathered along the course as scenery.
  arrange(path, seed) {
    const R = rng(seed); let k = 0; const placed = [];
    for (const s of this.islands) { let ok = false; for (let t = 0; t < 40 && !ok; t++) { const p = path[(k++ * 7) % path.length], a = R() * 6.3, d = 70 + s.r + R() * 230; s.x = p[0] + sin(a) * d; s.z = p[1] - cos(a) * d; ok = path.every(q => hypot(loopDelta(q[0] - s.x), loopDelta(q[1] - s.z)) > 48 + s.r * 1.1) && placed.every(q => hypot(loopDelta(q.x - s.x), loopDelta(q.z - s.z)) > 40 + q.r + s.r); } if (!ok) { s.x = path[0][0] + 1200; s.z = path[0][1] + placed.length * 80; } placed.push(s); }
  }
  makeGate() {
    const b = new Builder(); b.add(new THREE.TorusGeometry(10, .22, 6, 30, PI), '#ffffff', { glow: 1 });
    for (const s of [-1, 1]) b.add(cyl(.9, 1.2, 1.3, 8), '#ff7b6b', { pos: [s * 10, .1, 0] }).add(ico(.8, 1), '#fff0c0', { pos: [s * 10, 1.6, 0], glow: 1 });
    for (let i = 1; i < 8; i++) { const a = i / 8 * PI; b.add(ico(.42, 1), '#ffffff', { pos: [cos(a) * 10, sin(a) * 10 - .75, 0], glow: 1 }); } return b.geometry();
  }
  addGate(x, z, h) { const g = new THREE.Mesh(this.gateGeo, flatMaterial()); g.rotation.y = -h; this.scene.add(g); const o = { g, x, z, h, done: false, prev: null, flash: 0 }; this.gates.push(o); return o; }
  addBeacon(def, x, z) {
    const g = new THREE.Group(), beam = new THREE.Mesh(cyl(3.4, 3.4, 130, 20, 1).translate(0, 65, 0), new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color('#ffe08a') }, p: U.uPulse }, transparent: true, depthWrite: false, side: THREE.FrontSide, vertexShader: 'varying float y,e;void main(){y=position.y/130.;vec4 q=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);e=abs(dot(n,normalize(vec3(q.x,0.,q.z))));gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float y,e;uniform vec3 c;uniform float p;void main(){gl_FragColor=vec4(c,e*e*pow(1.-y,1.7)*(.42+.2*p));}' }));
    const b = new Builder().add(cyl(3.2, 4, 1.2, 12), '#fff1dc').add(cyl(2.2, 2.2, .5, 12), '#ffe08a', { pos: [0, .8, 0], glow: 1 }); g.add(beam, new THREE.Mesh(b.geometry(), flatMaterial())); this.scene.add(g); this.beacons.push({ g, beam, def, x, z });
  }
  addLight(x, z, y = 1.1) { if (this.lights.length < 140) this.lights.push({ x, z, y, t: this.lights.length }); }
  makeWhale() {
    const b = new Builder(), c = '#5f7fd6', s = new THREE.SphereGeometry(1, 18, 12); b.add(s, c, { scale: [3, 2.7, 8.5], flat: false }).add(s, '#eaf0ff', { pos: [0, -.7, -1], scale: [2.6, 2.2, 7.2], flat: false }).add(s, c, { pos: [0, .3, 8], scale: [1.1, 1, 4.5], flat: false });
    for (const q of [-1, 1]) b.add(s, c, { pos: [q * 2.1, .5, 12.4], scale: [2.4, .3, 1.2], rot: [0, -q * .5, 0], flat: false }).add(s, c, { pos: [q * 3.7, -1, -2.5], scale: [2.6, .3, 1.1], rot: [0, q * .5, -q * .4], flat: false }).add(ico(.24, 1), '#ffffff', { pos: [q * 2.62, .1, -5], glow: 1 });
    for (let i = 0; i < 22; i++) { const a = i * 2.4, z = -6 + i * .58, k = Math.sqrt(max(0, 1 - (z / 8.5) ** 2)); b.add(ico(.17), '#a8fff0', { pos: [sin(a) * 1.5 * k, 2.6 * k * cos(sin(a) * .5), z], glow: 1 }); }
    const m = new THREE.Mesh(b.geometry(), flatMaterial()), ring = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#a8fff0', transparent: true, opacity: .7, depthWrite: false })); m.visible = ring.visible = false; this.scene.add(m, ring); return { m, ring, x: 0, z: 0, h: 0, on: false, r: 24 };
  }
  addRival(x, z, h, colors, skill) {
    const g = new THREE.Group(), b = new Builder(); b.add(new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, PI / 2, PI / 2), colors[0], { scale: [1.05, .9, 3], pos: [0, .7, 0], flat: false }).add(cyl(1, 1, .12, 14), '#e8b072', { scale: [1.05, 1, 3], pos: [0, .7, 0] }).add(cyl(.05, .08, 7, 6), '#d99a5b', { pos: [0, 4, -.6] }).add(ico(.32, 1), '#8a5038', { pos: [0, 1.7, 1.4] }).add(cyl(.2, .28, .8, 7), colors[1], { pos: [0, 1.1, 1.4] });
    g.add(new THREE.Mesh(b.geometry(), flatMaterial({ double: true })));
    const sg = new THREE.PlaneGeometry(1, 1, 5, 6), P = sg.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getX(i) + .5, u = P.getY(i) + .5; P.setXYZ(i, sin(PI * v) * .55 * (1 - u * .7), .9 + u * 6.3, v * (1 - u * .96) * 3); }
    const sail = new THREE.Mesh(new Builder().add(sg, colors[1], { flat: false }).geometry(), flatMaterial({ double: true })); sail.position.z = -.55; g.add(sail); this.scene.add(g);
    const r = { g, sail, x, z, h, speed: 0, skill, next: 0, off: 0, done: 0, tack: 1, color: colors[1] }; this.rivals.push(r); return r;
  }
  clearCourse() { for (const a of [this.gates, this.rivals]) { a.forEach(o => this.scene.remove(o.g)); a.length = 0; } this.lights.length = 0; this.whale.on = false; }
  splash(x, z, n, power) { for (const s of this.spray) { if (n <= 0) break; if (s.l > 0) continue; n--; const a = Math.random() * 6.3; s.l = .7 + Math.random() * .6; s.p.set(x + cos(a), .4, z + sin(a) * 1.6); s.v.set(cos(a) * power * .8, power * (.6 + Math.random() * .7), sin(a) * power * .8); s.p.y = height(s.p.x, s.p.z); } }

  update(dt, g) {
    const { boat, wind, m } = g, bx = boat.x, bz = boat.z, foam = U.c_foam.value, o = this.o; let hit = null, gi = 0;
    const GP = this.glow.geometry.attributes.position, GC = this.glow.geometry.attributes.aC, halo = (x, y, z, c, s, k = 1) => { if (gi < this.GN) { GP.setXYZ(gi, x, y, z); GC.setXYZW(gi, c.r * k, c.g * k, c.b * k, s); gi++; } };
    for (const s of this.islands) { const x = loopDelta(s.x - bx), z = loopDelta(s.z - bz), d = hypot(x, z); s.g.visible = d < 1250; s.g.position.set(x, 0, z); s.g.userData.tick?.(m); const f = s.g.userData.foam; if (f) { f.scale.setScalar(1 + .035 * m.pulse); f.material.color.copy(foam); }
      if (s.kind === 'arch') { const c = Math.cos(s.g.rotation.y), sn = Math.sin(s.g.rotation.y), k = s.g.scale.x; for (const q of [-1, 1]) { const px = x + c * 17 * q * k, pz = z - sn * 17 * q * k, pd = hypot(px, pz), rr = 12.5 * k; if (pd < rr) hit = { x: -px / pd, z: -pz / pd, k: rr - pd }; } }
      else if (d < s.r + 2) hit = { x: -x / d, z: -z / d, k: s.r + 2 - d }; }
    for (const b of this.beacons) { b.g.visible = g.free && g.mode !== 'title'; if (!g.free) continue; const x = loopDelta(b.x - bx), z = loopDelta(b.z - bz); b.d = hypot(x, z); b.g.position.set(x, height(x, z), z); b.rx = x; b.rz = z; halo(x, 3, z, b.beam.material.uniforms.c.value, g.mode === 'title' ? 0 : 20, .35 + .3 * m.pulse); }
    for (const b of this.balloons) { b.x += sin(wind.to) * dt * 1.6; b.z -= cos(wind.to) * dt * 1.6; b.g.position.set(loopDelta(b.x - bx), b.y + sin(m.beat * PI / 4 + b.k) * 2.4, loopDelta(b.z - bz)); b.g.rotation.y = b.k + m.beat * .05; b.g.scale.setScalar(1 + .025 * m.pulse); }
    // gates
    const next = this.gates.find(q => !q.done);
    for (const q of this.gates) { const x = q.x - bx, z = q.z - bz; q.g.position.set(x, height(x, z) * .6, z); q.flash = max(0, q.flash - dt * 1.4); const u = q.g.material.uniforms; u.uTint.value.copy(q === next ? U.c_accent.value : foam); if (q.done) u.uTint.value.multiplyScalar(.6); q.g.scale.setScalar((q === next ? 1 + .05 * m.pulse : .94) + q.flash * .35); if (q === next || q.flash) for (const s of [-1, 1]) halo(x + cos(q.h) * 10 * s, 1.8, z + sin(q.h) * 10 * s, U.c_accent.value, 9 + 5 * m.pulse, .9); }
    // drifting lights
    let n = 0; const col = U.c_accent.value, warm = new THREE.Color('#ffe9b8');
    for (let i = this.lights.length - 1; i >= 0; i--) { const L = this.lights[i]; let x = L.x - bx, z = L.z - bz, d = hypot(x, z);
      if (d < 9 && abs(boat.y - height(x, z)) < 7) { L.pull = min(1, (L.pull || 0) + dt * 5); L.x -= x / d * L.pull * 30 * dt; L.z -= z / d * L.pull * 30 * dt; }
      if (d < 3.4) { this.lights.splice(i, 1); g.onLight(L); this.splash(x, z, 3, 3); continue; } if (d > 420) { if (g.free) this.lights.splice(i, 1); continue; }
      const y = height(x, z) + L.y + .35 * sin(m.beat * PI + L.t * .8), s = 1 + .35 * m.pulse; o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); if (n < 140) this.orbs.setMatrixAt(n++, o.matrix); halo(x, y, z, L.t % 2 ? col : warm, 3.6 + 2 * m.pulse, .7); }
    this.orbs.count = n; this.orbs.instanceMatrix.needsUpdate = true;
    // wind
    const wx = sin(wind.to), wz = -cos(wind.to), W = this.wu; W.uOff.value.x = (W.uOff.value.x + (wx * wind.speed * 1.5 - boat.vx) * dt) % 150; W.uOff.value.y = (W.uOff.value.y + (wz * wind.speed * 1.5 - boat.vz) * dt) % 150; W.uDir.value.set(wx, wz); W.uLen.value = 5 + wind.speed * .4;
    this.ring.position.set(0, boat.airborne ? height(0, 0) : boat.y, 0); this.ru.uW.value = wind.to + PI; this.ru.uE.value += ((g.playing ? .8 : 0) * (1 - .7 * m.drop) - this.ru.uE.value) * min(1, dt * 3);
    this.updateWake(dt, boat, m, foam); this.updateLife(dt, g, halo); this.updateSpray(dt, boat, foam);
    for (; gi < this.GN; gi++) GC.setXYZW(gi, 0, 0, 0, 0); GP.needsUpdate = GC.needsUpdate = true; return hit;
  }
  updateWake(dt, boat, m, foam) {
    this.wakeT -= dt; const w = this.wakePts; if (this.wakeT <= 0 || !w.length) { this.wakeT = .075; w.unshift({ x: boat.x - sin(boat.h) * 2.2, z: boat.z + cos(boat.h) * 2.2, h: boat.h, s: boat.airborne ? 0 : clamp(boat.speed / 16, 0, 1.4), a: 0 }); if (w.length > this.WN - 1) w.pop(); }
    const P = this.wake.map(q => q.geometry.attributes.position); this.wake.forEach((q, i) => { q.material.color.copy(foam); q.material.opacity = [.55, .55, .08 + .16 * m.pulse * m.groove][i]; });
    for (let i = 0; i < this.WN; i++) { const p = i === 0 ? { x: boat.x - sin(boat.h) * 1.9, z: boat.z + cos(boat.h) * 1.9, h: boat.h, s: boat.airborne ? 0 : clamp(boat.speed / 16), a: 0 } : w[min(i - 1, w.length - 1)]; if (i) p.a += dt; const x = p.x - boat.x, z = p.z - boat.z, k = i / this.WN, sp = .7 + p.a * 1.75 * p.s, tk = p.s * .5 * (1 - k) * (.35 + k * 1.6) * (.75 + .45 * sin(p.x * .5 + p.z * .4)), c = cos(p.h), s = sin(p.h);
      [[-sp - tk, -sp], [sp, sp + tk], [-sp, sp]].forEach(([l, r], j) => { if (j === 2 && p.s === 0) l = r = 0; const ax = x + c * l, az = z + s * l, ex = x + c * r, ez = z + s * r; P[j].setXYZ(i * 2, ax, height(ax, az) + .1, az); P[j].setXYZ(i * 2 + 1, ex, height(ex, ez) + .1, ez); }); }
    P.forEach(p => { p.needsUpdate = true; });
  }
  updateSpray(dt, boat, foam) {
    if (!boat.airborne && boat.speed > 9 && Math.random() < dt * boat.speed * 1.6) { const s = this.spray.find(q => q.l <= 0); if (s) { const q = Math.random() < .5 ? -1 : 1, sh = sin(boat.h), ch = cos(boat.h); s.l = .5 + Math.random() * .3; s.p.set(sh * 2.8 + ch * q * .5, boat.y + .3, -ch * 2.8 + sh * q * .5); s.v.set(ch * q * 3.2 - sh * 2 + boat.vx * .55, 2.6 + Math.random() * 2, sh * q * 3.2 + ch * 2 + boat.vz * .55); } }
    const o = this.o; this.sprayMesh.material.color.copy(foam); this.spray.forEach((s, i) => { if (s.l > 0) { s.l -= dt; s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.p.x -= boat.vx * dt; s.p.z -= boat.vz * dt; } o.position.copy(s.p); o.scale.setScalar(max(0.0001, min(1, s.l * 2.4))); o.updateMatrix(); this.sprayMesh.setMatrixAt(i, o.matrix); }); this.sprayMesh.instanceMatrix.needsUpdate = true;
  }
  updateLife(dt, g, halo) {
    const { boat, m } = g, o = this.o, t = U.uTime.value;
    for (let i = 0; i < 18; i++) { const f = floor(i / 9), k = i % 9 - 4, a = t * .05 + f * 2.6, r = 85 + f * 50; o.position.set(cos(a) * r - sin(a) * abs(k) * 3.4 + cos(a) * k * 3.2, 25 + f * 12 + sin(t * .7 + i) * 1.2, sin(a) * r + cos(a) * abs(k) * 3.4 * -1 + sin(a) * k * 3.2); o.rotation.set(0, -a + PI, 0); o.scale.setScalar(1); o.updateMatrix(); this.birds.setMatrixAt(i, o.matrix); } this.birds.instanceMatrix.needsUpdate = true;
    // dolphins join in when the music is going well, one leap every four beats
    const party = g.flow > .72 || m.drop > .3; for (const D of this.dolphins) { const p = (m.beat / 4 + D.i * .25) % 1; if (p < (D.p || 0)) D.on = party && boat.speed > 7; D.p = p; D.d.visible = D.on && p < .5; if (!D.d.visible) continue; const q = p * 2, side = (D.i % 2 ? 1 : -1) * (6.5 + D.i * 1.4), f = (q - .4) * 11, sh = sin(boat.h), ch = cos(boat.h), x = sh * f + ch * side, z = -ch * f + sh * side; D.d.position.set(x, height(x, z) - 1.2 + sin(q * PI) * 5, z); D.d.rotation.set(cos(q * PI) * .95, -boat.h, 0, 'YXZ'); if (!D.sp && q > .06) { D.sp = 1; this.splash(x, z, 5, 4); } if (q > .9 && D.sp === 1) { D.sp = 2; this.splash(x, z, 6, 4); } if (q < .05) D.sp = 0; }
    const w = this.whale; w.m.visible = w.ring.visible = w.on; if (w.on) { const x = w.x - boat.x, z = w.z - boat.z, br = sin(m.beat * PI / 8); w.m.position.set(x, height(x, z) - 1.6 + br * 1.5, z); w.m.rotation.set(cos(m.beat * PI / 8) * .16, -w.h, 0, 'YXZ'); w.ring.position.set(x, 1.7, z); w.ring.scale.setScalar(w.r * (1 + .02 * m.pulse)); w.ring.material.opacity = w.near ? .95 : .4; w.ring.material.depthTest = false; halo(x, 2, z, U.c_accent.value, 34, .22 + (w.near ? .25 : .05)); if (br > .92 && Math.random() < dt * 30) this.splash(x - sin(w.h) * -5, z + cos(w.h) * -5, 2, 7); }
    for (const r of this.rivals) { const x = r.x - boat.x, z = r.z - boat.z; r.g.position.set(x, height(x, z) - .1, z); const a = wrap(r.h - g.wind.to - PI), sd = Math.sign(a) || 1; r.b = (r.b || 0) + (sd - (r.b || 0)) * min(1, dt * 4); r.g.rotation.set(0, -r.h, -r.b * .2, 'YXZ'); r.sail.rotation.y = r.b * boomAngle(bestTrim(a)); r.sail.scale.x = r.b || .01; }
  }
  // Rivals sail by the same rules: they have to tack upwind too.
  stepRivals(dt, wind, gates, go, pace) {
    for (const r of this.rivals) { const q = gates[r.next]; let want = r.h; if (q) { const x = q.x + cos(q.h) * r.off - r.x, z = q.z + sin(q.h) * r.off - r.z, up = wind.to + PI, to = Math.atan2(x, -z), a = wrap(to - up), lim = .86; want = to; if (abs(a) < lim) { if (abs(a) > lim - .28 && Math.sign(a) !== r.tack && a) r.tack = Math.sign(a); else if (abs(a) > .5 && Math.sign(a) !== r.tack) r.tack = Math.sign(a); want = up + r.tack * lim; } else r.tack = Math.sign(a);
        const al = (r.x - q.x) * sin(q.h) - (r.z - q.z) * cos(q.h); if (al > 0 && hypot(x, z) < 14 || hypot(x, z) < 6) { r.next++; if (!gates[r.next]) r.done = go; } }
      r.h = wrap(r.h + clamp(wrap(want - r.h), -1.1 * dt, 1.1 * dt)); const v = go > 0 ? wind.speed * polar(wrap(r.h - wind.to - PI)) * r.skill * pace : 0; r.speed += (v - r.speed) * min(1, dt * .7); r.x += sin(r.h) * r.speed * dt; r.z -= cos(r.h) * r.speed * dt; }
  }
}
