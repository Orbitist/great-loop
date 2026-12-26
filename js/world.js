// Everything out on the water that is not your boat. The sea is a loop: sail far enough in any
// direction and you come back round. Objects keep absolute positions and are drawn relative to the boat.
import * as THREE from '../vendor/three.module.min.js';
import { Builder, flatMaterial, glowSprite, glowTexture } from './scenery.js';
import { U } from './palettes.js';
import { height } from './waves.js';
import { clamp, wrap, strip, polar, boomAngle, bestTrim } from './boat.js';
import { KINDS, ALIGNED, lotus, cyl, cone, box, ico } from './islands.js';
import { REALMS, CELL, LOOP } from './realms.js';
import { Creatures, whaleGeometry } from './creatures.js';
import { planeModel } from './plane.js';

const { sin, cos, PI, floor, abs, min, max, hypot } = Math;
export { LOOP };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const loopDelta = d => { d = ((d + LOOP / 2) % LOOP + LOOP) % LOOP; return d - LOOP / 2; };

const GROW = { shell: 1.45, stilts: 1.4, lotusPool: 1.6, anemone: 1.25, choir: 1.25, organ: 1.3, dunes: 1.2 };
const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };

export class World {
  constructor(scene) {
    this.scene = scene; this.islands = []; this.beacons = []; this.gates = []; this.lights = []; this.rivals = [];
    const R = rng(7), mat = flatMaterial();
    let seed = 0; for (const L of REALMS) L.kinds.forEach((kind, i) => {
      const g = new THREE.Group(), b = new Builder(), q = 100 + seed++ * 17, r = KINDS[kind](b, rng(q), g), geo = b.geometry(); g.add(new THREE.Mesh(geo, mat)); geo.computeBoundingBox();
      const scale = (.95 + R() * .5) * (GROW[kind] || 1), u = g.userData, home = this.homeSpot(L, i, R, r * scale || 45); g.scale.setScalar(scale); g.rotation.y = ALIGNED.includes(kind) ? .32 : R() * 6; scene.add(g);
      if (r) { const f = new THREE.Mesh(new THREE.RingGeometry(r * .92, r * 1.12, 26).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .32, depthWrite: false })); f.position.y = .5; g.add(f); u.foam = f; }
      this.islands.push({ g, kind, realm: L.id, x: home[0], z: home[1], home, r: r * scale, scale, top: max(u.top || 0, r ? geo.boundingBox.max.y : 0) * scale });
    });
    // glow halos: one draw call for every light on the water
    const N = this.GN = 320, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(N * 4), 4));
    this.glow = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { tex: { value: glowTexture() }, uPx: this.px = { value: 900 } }, ...additive,
      vertexShader: 'attribute vec4 aC;varying vec3 vC;uniform float uPx;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vC=aC.rgb;gl_Position=projectionMatrix*p;gl_PointSize=min(uPx*.11,aC.a*uPx/max(1.,-p.z));}',
      fragmentShader: 'uniform sampler2D tex;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(tex,gl_PointCoord).r,1.);}' })); this.glow.frustumCulled = false; scene.add(this.glow);
    this.orbs = new THREE.InstancedMesh(new Builder().add(ico(.42, 1), '#fff6d8', { glow: 1 }).geometry(), flatMaterial(), 140); this.orbs.frustumCulled = false; scene.add(this.orbs);
    // wind you can see
    const wn = 46, sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); sg.setIndex([0, 1, 2, 1, 3, 2]); const seeds = new Float32Array(wn * 4); for (let i = 0; i < wn * 4; i++) seeds[i] = R(); sg.setAttribute('aS', new THREE.InstancedBufferAttribute(seeds, 4)); sg.instanceCount = wn;
    this.wu = { uAlt: { value: 0 }, uOff: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(0, 1) }, uLen: { value: 9 }, uT: U.uTime, col: U.c_foam };
    this.streaks = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: this.wu, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aS;uniform vec2 uOff,uDir;uniform float uLen,uT,uAlt;varying float vA;varying vec2 vU;
        void main(){vec2 B=vec2(150.);vec2 q=mod(aS.xy*B+uOff,B)-B*.5;float life=fract(aS.w+uT*.22);float x=position.x*uLen*(.6+aS.z);
        vec2 s=vec2(-uDir.y,uDir.x);float bend=sin(position.x*3.+aS.w*6.+uT*1.5)*.5;vec2 p=q+uDir*x+s*bend;
        vec3 w=vec3(p.x,uAlt+2.6+aS.z*9.+sin(x*.4+uT)*.35+position.y*.045,p.y);vA=sin(life*3.1416)*smoothstep(74.,45.,length(q))*smoothstep(5.,13.,length(q));vU=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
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
    this.whale = this.makeWhale(); this.gateGeo = this.makeGate(); this.hoopGeo = this.makeHoop(); this.planes = []; this.buds = []; this.pads = []; this.racers = [];
    this.life = new Creatures(scene, this.islands, rng(31));
    // motes: petals, snow, sparks or fireflies, depending on where you are
    const mn = 150, mg = new THREE.BufferGeometry(), mp = new Float32Array(mn * 3); for (let i = 0; i < mn * 3; i++) mp[i] = R(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.mu = { uF: { value: 0 }, uO: { value: new THREE.Vector3() }, uC: { value: new THREE.Color('#ffe9b8') }, uS: { value: 1.2 }, uW: { value: 1 }, uK: { value: .8 }, uT: U.uTime, uP: U.uPulse, uG: U.uGroove, uPx: this.px, tex: { value: glowTexture() } };
    this.motes = new THREE.Points(mg, new THREE.ShaderMaterial({ uniforms: this.mu, ...additive, vertexShader: `uniform vec3 uO;uniform float uF,uS,uW,uT,uP,uG,uPx;varying float vA;void main(){vec3 B=vec3(90.,46.,90.);vec3 q=mod(position*B-uO+vec3(0.,uF,0.)+vec3(sin(uT*.7+position.y*40.),0.,cos(uT*.6+position.x*40.))*uW,B)-B*.5;q.y+=uO.y;vec4 p=viewMatrix*vec4(q,1.);float d=length(p.xyz);vA=smoothstep(48.,26.,d)*smoothstep(2.,7.,d)*step(.2,q.y);gl_Position=projectionMatrix*p;gl_PointSize=min(uPx*.03,uS*(.55+position.x*.6)*(1.+.6*uP*uG)*uPx*.62/max(1.,-p.z));}`, fragmentShader: 'uniform sampler2D tex;uniform vec3 uC;uniform float uK;varying float vA;void main(){gl_FragColor=vec4(uC*texture2D(tex,gl_PointCoord).r*vA*uK,1.);}' })); this.motes.frustumCulled = false; scene.add(this.motes); this.fallY = 0;
    this.rest = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 40).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthWrite: false, depthTest: false })); this.rest.renderOrder = 2; this.rest.visible = false; scene.add(this.rest);
    this.mc = new THREE.Color(); this.m4 = new THREE.Matrix4(); this.o = new THREE.Object3D(); this.trailT = 2; this.R = R;
  }
  homeSpot(L, i, R, r) { // a showpiece in the middle of each place with the rest in a ring; home keeps its middle clear for you
    const cx = L.at[0] * CELL, cz = L.at[1] * CELL, n = L.kinds.length, home = L.id === 'home'; if (!i && !home) return [cx + (R() - .5) * 60, cz + (R() - .5) * 60];
    let p; for (let t = 0; t < 60; t++) { const a = i / n * PI * 2 + .95 + (R() - .5) * .5, d = home ? 185 + (i % 3) * 95 + R() * 50 : 185 + (i % 2) * 105 + R() * 70; p = [cx + sin(a) * d, cz - cos(a) * d]; if (this.islands.every(s => hypot(loopDelta(s.x - p[0]), loopDelta(s.z - p[1])) > (s.r || 45) + r + 45)) break; } return p;
  }
  goHome() { for (const s of this.islands) { [s.x, s.z] = s.home; s.off = false; } this.life.home(); }
  // Challenges get open water with the islands gathered along the course as scenery.
  arrange(path, seed, realms = ['home']) {
    const R = rng(seed), placed = [], order = [...this.islands].map(s => [realms.includes(s.realm) ? 0 : 1, R(), s]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); let k = 0;
    order.forEach(([, , s], n) => { s.off = true; if (n >= 20) return; const r = s.r || (s.kind === 'skyisle' ? 60 : 42); for (let t = 0; t < 50 && s.off; t++) { const p = path[(k++ * 7) % path.length], a = R() * 6.3, d = 62 + r + R() * 210; s.x = p[0] + sin(a) * d; s.z = p[1] - cos(a) * d; if (path.every(q => hypot(loopDelta(q[0] - s.x), loopDelta(q[1] - s.z)) > 44 + r * 1.1) && placed.every(q => hypot(loopDelta(q.x - s.x), loopDelta(q.z - s.z)) > 40 + (q.r || 45) + r)) { s.off = false; placed.push(s); } } });
    this.life.arrange(path, realms, R);
  }
  makeHoop() { const b = new Builder(); b.add(new THREE.TorusGeometry(12, .32, 6, 44), '#ffffff', { glow: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; b.add(ico(i % 3 ? .55 : .95, 1), i % 3 ? '#ffffff' : '#fff0c0', { pos: [cos(a) * 12, sin(a) * 12, 0], glow: 1 }); } return b.geometry(); }
  addHoop(x, y, z, h) { const g = new THREE.Mesh(this.hoopGeo, flatMaterial()); g.rotation.y = -h; this.scene.add(g); const o = { g, x, y, z, h, hoop: true, done: false, prev: null, flash: 0 }; this.gates.push(o); return o; }
  addPlane(def, x, z, h) { const m = planeModel(def.colors); this.scene.add(m.g); const s = glowSprite('#ffe9a8', 13, .5); s.position.y = 4; m.g.add(s); const p = { ...m, s, def, x, z, h, off: false }; this.planes.push(p); return p; }
  addBud(x, z, i) { const l = lotus(8.5, ['#ff9ee0', '#b79bff', '#8ff5ff', '#ffd98a'][i % 4]); l.g.add(new THREE.Mesh(new Builder().add(cyl(1.7, 1.6, .12, 14), '#2fae8f').geometry(), flatMaterial())); this.scene.add(l.g); this.buds.push({ ...l, x, z, i, open: false, k: 0 }); }
  addPad(x, z) { const g = new THREE.Group(); [[3, '#ffffff', .9], [11, '#ffd166', .75], [22, '#ff8f7a', .6], [36, '#ffffff', .35]].forEach(([r, c, o]) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - (r > 5 ? 1.5 : 3), r, 48).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: false })); m.renderOrder = 1; g.add(m); }); this.scene.add(g); this.pads.push({ g, x, z, score: null }); }
  setRace(curve, rivals) { // rival planes follow one smooth line through the hoops, each a little off centre
    curve.arcLengthDivisions = 600; const end = curve.getLength(), pts = curve.getSpacedPoints(600); this.race = { curve, end, at: this.gates.map(q => { let b = 0, bd = 1e9; pts.forEach((p, i) => { const d = hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; b = i; } }); return b / 600 * end; }) };
    rivals.forEach(([hull, b, v], i) => { const m = planeModel({ hull, a: b, b }); this.scene.add(m.g); this.racers.push({ ...m, s: 0, v, i, sp: 0, off: [-7, 7, 0][i], up: [2, -1, 5][i] }); });
  }
  stepRace(dt, me, t) { for (const r of this.racers) { const pace = clamp(1 + (me - r.s) * .0011, .9, 1.13); r.sp += (r.v * pace * (1 + .05 * sin(t * .5 + r.i * 2)) - r.sp) * min(1, dt * .8); r.s = min(this.race.end, r.s + r.sp * dt); } }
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
    const m = new THREE.Mesh(whaleGeometry(), flatMaterial()), ring = new THREE.Mesh(new THREE.RingGeometry(.955, 1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#a8fff0', transparent: true, opacity: .7, depthWrite: false })); m.visible = ring.visible = false; this.scene.add(m, ring); return { m, ring, x: 0, z: 0, h: 0, on: false, r: 24 };
  }
  addRival(x, z, h, colors, skill) {
    const g = new THREE.Group(), b = new Builder(); b.add(new THREE.SphereGeometry(1, 10, 6, 0, PI * 2, PI / 2, PI / 2), colors[0], { scale: [1.05, .9, 3], pos: [0, .7, 0], flat: false }).add(cyl(1, 1, .12, 14), '#e8b072', { scale: [1.05, 1, 3], pos: [0, .7, 0] }).add(cyl(.05, .08, 7, 6), '#d99a5b', { pos: [0, 4, -.6] }).add(ico(.32, 1), '#8a5038', { pos: [0, 1.7, 1.4] }).add(cyl(.2, .28, .8, 7), colors[1], { pos: [0, 1.1, 1.4] });
    g.add(new THREE.Mesh(b.geometry(), flatMaterial({ double: true })));
    const sg = new THREE.PlaneGeometry(1, 1, 5, 6), P = sg.attributes.position; for (let i = 0; i < P.count; i++) { const v = P.getX(i) + .5, u = P.getY(i) + .5; P.setXYZ(i, sin(PI * v) * .55 * (1 - u * .7), .9 + u * 6.3, v * (1 - u * .96) * 3); }
    const sail = new THREE.Mesh(new Builder().add(sg, colors[1], { flat: false }).geometry(), flatMaterial({ double: true })); sail.position.z = -.55; g.add(sail); this.scene.add(g);
    const r = { g, sail, x, z, h, speed: 0, skill, next: 0, off: 0, done: 0, tack: 1, color: colors[1] }; this.rivals.push(r); return r;
  }
  clearCourse() { this.whale.alt = 0; this.whale.near = false; for (const a of [this.gates, this.rivals, this.buds, this.pads, this.racers]) { a.forEach(o => this.scene.remove(o.g)); a.length = 0; } this.lights.length = 0; this.whale.on = false; }
  // turn a landing plane away from rock
  steerClear(b) { let a = 0; for (const s of this.islands) { if (s.off || !(s.d < 230) || s.d < s.r) continue; const x = loopDelta(s.x - b.x), z = loopDelta(s.z - b.z), q = wrap(Math.atan2(x, -z) - b.h), w = Math.atan(((s.r || 40) + 22) / s.d); if (abs(q) < w) a -= (Math.sign(q) || 1) * (w - abs(q)) * 2.2 * min(1, 170 / s.d); } return clamp(a, -1, 1); }
  splash(x, z, n, power) { for (const s of this.spray) { if (n <= 0) break; if (s.l > 0) continue; n--; const a = Math.random() * 6.3; s.l = .7 + Math.random() * .6; s.p.set(x + cos(a), .4, z + sin(a) * 1.6); s.v.set(cos(a) * power * .8, power * (.6 + Math.random() * .7), sin(a) * power * .8); s.p.y = height(s.p.x, s.p.z); } }

  update(dt, g) {
    const { boat, wind, m } = g, bx = boat.x, bz = boat.z, foam = U.c_foam.value, o = this.o; let hit = null, gi = 0;
    const GP = this.glow.geometry.attributes.position, GC = this.glow.geometry.attributes.aC, halo = (x, y, z, c, s, k = 1) => { if (gi < this.GN) { GP.setXYZ(gi, x, y, z); GC.setXYZW(gi, c.r * k, c.g * k, c.b * k, s); gi++; } };
    const fly = boat.plane, dance = 1 + .03 * m.pulse * m.groove; if (fly) boat.over = 0;
    const shove = (px, pz, pd, k) => { if (k > 0 && !(hit && hit.k > k)) hit = { x: -px / (pd || 1), z: -pz / (pd || 1), k }; }; // the deepest overlap wins, and nothing ever pulls you in
    for (const s of this.islands) { const x = loopDelta(s.x - bx), z = loopDelta(s.z - bz), d = hypot(x, z), u = s.g.userData, k = s.scale; s.d = d; s.g.visible = !s.off && d < 1350; if (!s.g.visible) continue; s.g.position.set(x, u.bob ? u.bob(m) : 0, z); s.g.scale.set(k, k * dance, k); u.tick?.(m, g.time); if (u.foam) { u.foam.scale.setScalar(1 + .035 * m.pulse); u.foam.material.color.copy(foam); }
      if (d > 260) continue; const c = cos(s.g.rotation.y), sn = sin(s.g.rotation.y);
      if (u.pillars) for (const [ax, az, ar] of u.pillars) { const px = x + (c * ax + sn * az) * k, pz = z + (-sn * ax + c * az) * k, pd = hypot(px, pz), rr = ar * k; if (pd < rr && !(fly && boat.y > 46 * k)) shove(px, pz, pd, rr - pd); }
      if (u.balls && fly) for (const [ax, ay, az, ar] of u.balls) { const px = x + (c * ax + sn * az) * k, pz = z + (-sn * ax + c * az) * k, pd = hypot(px, pz), rr = ar * k + 5, dy = boat.y - ay * k; if (pd < rr && abs(dy) < rr * .95) { if (dy > rr * .35) boat.up = true; else shove(px, pz, pd, rr - pd); } }
      if (s.r && d < s.r + (fly ? 4 : 2)) { if (!fly || boat.y < s.top * .7) shove(x, z, d, s.r + 2 - d); else if (boat.y < s.top + 4) boat.up = true; }
      if (fly && d < (s.r || 40) + 16) boat.over = max(boat.over, (s.top || 46 * k) + 5); }
    for (const b of this.beacons) { b.g.visible = g.free && g.mode !== 'title'; b.d = 1e9; if (!g.free) continue; const x = loopDelta(b.x - bx), z = loopDelta(b.z - bz); b.d = hypot(x, z); b.g.position.set(x, height(x, z), z); b.rx = x; b.rz = z; halo(x, 3, z, b.beam.material.uniforms.c.value, g.mode === 'title' ? 0 : 20, .35 + .3 * m.pulse); }
    for (const b of this.balloons) { b.x += sin(wind.to) * dt * 1.6; b.z -= cos(wind.to) * dt * 1.6; b.g.position.set(loopDelta(b.x - bx), b.y + sin(m.beat * PI / 4 + b.k) * 2.4, loopDelta(b.z - bz)); b.g.rotation.y = b.k + m.beat * .05; b.g.scale.setScalar(1 + .025 * m.pulse); }
    // moored planes
    for (const p of this.planes) { p.g.visible = g.free && !p.off && g.mode !== 'title'; p.d = 1e9; if (!p.g.visible) continue; const x = loopDelta(p.x - bx), z = loopDelta(p.z - bz); p.d = hypot(x, z); p.rx = x; p.rz = z; p.g.visible = p.d < 900; const y = height(x, z); p.g.position.set(x, y * .8, z); p.g.rotation.set(sin(m.beat * PI / 4) * .04, -p.h + sin(g.time * .1) * .2, sin(m.beat * PI / 2) * .07 * (.4 + m.groove)); p.prop.rotation.z = m.beat * PI / 2; p.s.material.opacity = .3 + .3 * m.pulse; halo(x, y + 7 + sin(m.beat * PI / 2), z, U.c_accent.value, 22, .4 + .3 * m.pulse); }
    for (const b of this.buds) { const x = b.x - bx, z = b.z - bz; b.k += ((b.open ? 1 : 0) - b.k) * min(1, dt * 4.5); b.g.position.set(x, height(x, z) * .7 + .2, z); b.g.scale.setScalar(8.5 * (1 + .3 * b.k + .06 * m.pulse)); b.set(b.k, m.beat); halo(x, 5, z, U.c_accent.value, b.open ? 40 : 18, (b.open ? .55 : .3) + .3 * m.pulse); }
    for (const [i, q] of this.pads.entries()) { const x = q.x - bx, z = q.z - bz, on = q.score === null; q.g.position.set(x, .8, z); q.g.visible = on && (i === 0 || this.pads[i - 1].score !== null); q.g.scale.setScalar(1 + .04 * m.pulse); }
    for (const r of this.racers) { const f = r.s / this.race.end, p = this.race.curve.getPointAt(min(.9999, f)), q = this.race.curve.getTangentAt(min(.9999, f)), h = Math.atan2(q.x, -q.z), dh = wrap(h - (r.h ?? h)); r.h = h; r.bk = (r.bk || 0) + (clamp(-dh / max(dt, .001) * .9, -.9, .9) - (r.bk || 0)) * min(1, dt * 4); const lift = min(1, r.s / 60); r.g.position.set(p.x + cos(h) * r.off - bx, max(height(p.x - bx, p.z - bz), p.y + r.up * lift + sin(m.beat * PI / 2 + r.i)), p.z + sin(h) * r.off - bz); r.g.rotation.set(clamp(q.y, -.5, .5), -h, r.bk); r.prop.rotation.z += dt * 24; }
    this.rest.visible = !!(fly && g.playing && boat.airborne && (g.showRest || boat.state === 'land')); if (this.rest.visible) { const d = boat.settle(), x = sin(boat.h) * d, z = -cos(boat.h) * d; this.rest.position.set(x, max(.6, height(x, z) + .3), z); this.rest.scale.setScalar(1 + .12 * m.pulse); this.rest.material.color.copy(U.c_accent.value); }
    // gates
    const next = this.gates.find(q => !q.done);
    for (const q of this.gates) { const x = q.x - bx, z = q.z - bz; q.g.position.set(x, q.hoop ? q.y + sin(m.beat * PI / 4 + q.x) * .6 : height(x, z) * .6, z); q.flash = max(0, q.flash - dt * 1.4); const u = q.g.material.uniforms; u.uTint.value.copy(q === next ? U.c_accent.value : foam); if (q.done) u.uTint.value.multiplyScalar(.6); q.g.scale.setScalar((q === next ? 1 + .05 * m.pulse : .94) + q.flash * .35); if (q === next || q.flash) for (const s of [-1, 1]) halo(x + cos(q.h) * (q.hoop ? 12 : 10) * s, q.hoop ? q.y : 1.8, z + sin(q.h) * (q.hoop ? 12 : 10) * s, U.c_accent.value, 9 + 5 * m.pulse, .9); }
    // drifting lights
    let n = 0; const col = U.c_accent.value, warm = new THREE.Color('#ffe9b8');
    for (let i = this.lights.length - 1; i >= 0; i--) { const L = this.lights[i]; let x = L.x - bx, z = L.z - bz, d = hypot(x, z), dy = height(x, z) + L.y - boat.y - 2;
      if (fly) { const e = hypot(d, dy); if (e < 17) { L.pull = min(1, (L.pull || 0) + dt * 6); const q = L.pull * 46 * dt / (e || 1); L.x -= x * q; L.z -= z * q; L.y -= dy * q; } if (e < 6) { this.lights.splice(i, 1); g.onLight(L); continue; } }
      else if (d < 9 && abs(dy + 2) < 7 + L.y) { L.pull = min(1, (L.pull || 0) + dt * 5); L.x -= x / d * L.pull * 30 * dt; L.z -= z / d * L.pull * 30 * dt; }
      if (!fly && d < 3.4 && L.y < 9) { this.lights.splice(i, 1); g.onLight(L); this.splash(x, z, 3, 3); continue; } if (d > 420) { if (g.free) this.lights.splice(i, 1); continue; }
      const y = height(x, z) + L.y + .35 * sin(m.beat * PI + L.t * .8), s = 1 + .35 * m.pulse; o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); if (n < 140) this.orbs.setMatrixAt(n++, o.matrix); halo(x, y, z, L.t % 2 ? col : warm, 3.6 + 2 * m.pulse, .7); }
    this.orbs.count = n; this.orbs.instanceMatrix.needsUpdate = true;
    // wind
    const wx = sin(wind.to), wz = -cos(wind.to), W = this.wu; W.uOff.value.x = (W.uOff.value.x + (wx * wind.speed * 1.5 - boat.vx) * dt) % 150; W.uOff.value.y = (W.uOff.value.y + (wz * wind.speed * 1.5 - boat.vz) * dt) % 150; W.uDir.value.set(wx, wz); W.uLen.value = 5 + wind.speed * .4; W.uAlt.value = fly ? max(0, boat.y - 7) : 0;
    const Q = this.mu, L0 = this.near(bx, bz).motes, qk = min(1, dt * .8); this.fallY = (this.fallY + (L0[2] || 0) * dt) % 4600; Q.uF.value = this.fallY; Q.uO.value.set(((bx - wx * g.time * 1.2) % 90 + 90) % 90, boat.y + 14, ((bz - wz * g.time * 1.2) % 90 + 90) % 90); Q.uC.value.lerp(this.mc.set(L0[0]), qk); Q.uS.value += (L0[1] - Q.uS.value) * qk; Q.uW.value += (L0[3] - Q.uW.value) * qk; Q.uK.value = g.mode === 'title' ? .5 : .85;
    this.ring.position.set(0, boat.airborne ? height(0, 0) : boat.y, 0); this.ru.uW.value = wind.to + PI; this.ru.uE.value += ((g.playing && !fly ? .8 : 0) * (1 - .7 * m.drop) - this.ru.uE.value) * min(1, dt * 3);
    this.updateWake(dt, boat, m, foam); this.updateLife(dt, g, halo); this.life.update(dt, g, halo, (x, z, n, p) => this.splash(x, z, n, p)); this.updateSpray(dt, boat, foam);
    for (; gi < this.GN; gi++) GC.setXYZW(gi, 0, 0, 0, 0); GP.needsUpdate = GC.needsUpdate = true; return hit;
  }
  near(x, z) { // which of the nine places is this?
    if (this.theme) return this.theme; const c = floor(loopDelta(x) / CELL + .5), r = floor(loopDelta(z) / CELL + .5), w = v => v < -1 ? 1 : v > 1 ? -1 : v; return REALMS.find(q => q.at[0] === w(c) && q.at[1] === w(r));
  }
  updateWake(dt, boat, m, foam) {
    this.wakeT -= dt; const w = this.wakePts; if (this.wakeT <= 0 || !w.length) { this.wakeT = .075; w.unshift({ x: boat.x - sin(boat.h) * 2.2, z: boat.z + cos(boat.h) * 2.2, h: boat.h, s: boat.airborne ? 0 : clamp(boat.speed / 16, 0, 1.4), a: 0 }); if (w.length > this.WN - 1) w.pop(); }
    const P = this.wake.map(q => q.geometry.attributes.position); this.wake.forEach((q, i) => { q.material.color.copy(foam); q.material.opacity = [.55, .55, .08 + .16 * m.pulse * m.groove][i]; });
    for (let i = 0; i < this.WN; i++) { const p = i === 0 ? { x: boat.x - sin(boat.h) * 1.9, z: boat.z + cos(boat.h) * 1.9, h: boat.h, s: boat.airborne ? 0 : clamp(boat.speed / 16), a: 0 } : w[min(i - 1, w.length - 1)]; if (i) p.a += dt; const x = p.x - boat.x, z = p.z - boat.z, k = i / this.WN, sp = .7 + p.a * 1.75 * p.s, tk = p.s * .5 * (1 - k) * (.35 + k * 1.6) * (.75 + .45 * sin(p.x * .5 + p.z * .4)), c = cos(p.h), s = sin(p.h);
      [[-sp - tk, -sp], [sp, sp + tk], [-sp, sp]].forEach(([l, r], j) => { if (j === 2 && p.s === 0) l = r = 0; const ax = x + c * l, az = z + s * l, ex = x + c * r, ez = z + s * r; P[j].setXYZ(i * 2, ax, height(ax, az) + .1, az); P[j].setXYZ(i * 2 + 1, ex, height(ex, ez) + .1, ez); }); }
    P.forEach(p => { p.needsUpdate = true; });
  }
  updateSpray(dt, boat, foam) {
    if (!(boat.plane ? boat.y - height(0, 0) > 5 : boat.airborne) && boat.speed > 9 && Math.random() < dt * boat.speed * 1.6) { const s = this.spray.find(q => q.l <= 0); if (s) { const q = Math.random() < .5 ? -1 : 1, sh = sin(boat.h), ch = cos(boat.h); s.l = .5 + Math.random() * .3; s.p.set(sh * 2.8 + ch * q * .5, boat.y + .3, -ch * 2.8 + sh * q * .5); s.v.set(ch * q * 3.2 - sh * 2 + boat.vx * .55, 2.6 + Math.random() * 2, sh * q * 3.2 + ch * 2 + boat.vz * .55); } }
    const o = this.o; this.sprayMesh.material.color.copy(foam); this.spray.forEach((s, i) => { if (s.l > 0) { s.l -= dt; s.v.y -= 11 * dt; s.p.addScaledVector(s.v, dt); s.p.x -= boat.vx * dt; s.p.z -= boat.vz * dt; } o.position.copy(s.p); o.scale.setScalar(max(0.0001, min(1, s.l * 2.4))); o.updateMatrix(); this.sprayMesh.setMatrixAt(i, o.matrix); }); this.sprayMesh.instanceMatrix.needsUpdate = true;
  }
  updateLife(dt, g, halo) {
    const { boat, m } = g, o = this.o, t = U.uTime.value;
    for (let i = 0; i < 18; i++) { const f = floor(i / 9), k = i % 9 - 4, a = t * .05 + f * 2.6, r = 85 + f * 50; o.position.set(cos(a) * r - sin(a) * abs(k) * 3.4 + cos(a) * k * 3.2, 25 + f * 12 + max(0, boat.y - 14) + sin(t * .7 + i) * 1.2, sin(a) * r + cos(a) * abs(k) * 3.4 * -1 + sin(a) * k * 3.2); o.rotation.set(0, -a + PI, 0); o.scale.setScalar(1); o.updateMatrix(); this.birds.setMatrixAt(i, o.matrix); } this.birds.instanceMatrix.needsUpdate = true;
    // dolphins join in when the music is going well, one leap every four beats
    const party = g.flow > .72 || m.drop > .3; for (const D of this.dolphins) { const p = (m.beat / 4 + D.i * .25) % 1; if (p < (D.p || 0)) D.on = party && boat.speed > 7 && boat.y < 16; D.p = p; D.d.visible = D.on && p < .5; if (!D.d.visible) continue; const q = p * 2, side = (D.i % 2 ? 1 : -1) * (6.5 + D.i * 1.4), f = (q - .4) * 11, sh = sin(boat.h), ch = cos(boat.h), x = sh * f + ch * side, z = -ch * f + sh * side; D.d.position.set(x, height(x, z) - 1.2 + sin(q * PI) * 5, z); D.d.rotation.set(cos(q * PI) * .95, -boat.h, 0, 'YXZ'); if (!D.sp && q > .06) { D.sp = 1; this.splash(x, z, 5, 4); } if (q > .9 && D.sp === 1) { D.sp = 2; this.splash(x, z, 6, 4); } if (q < .05) D.sp = 0; }
    const w = this.whale; w.m.visible = w.ring.visible = w.on; if (w.on) { const x = w.x - boat.x, z = w.z - boat.z, br = sin(m.beat * PI / 8); w.m.position.set(x, w.alt ? w.alt + br * 1.5 : height(x, z) - 1.6 + br * 1.5, z); w.m.scale.setScalar(w.alt ? 1.25 : 1); w.m.rotation.set(cos(m.beat * PI / 8) * .16, -w.h, 0, 'YXZ'); w.ring.position.set(x, w.alt || 1.7, z); w.ring.scale.setScalar(w.r * (1 + .02 * m.pulse)); w.ring.material.opacity = w.near ? .95 : .4; w.ring.material.depthTest = false; halo(x, w.alt || 2, z, U.c_accent.value, w.alt ? 60 : 34, .22 + (w.near ? .25 : .05)); if (!w.alt && br > .92 && Math.random() < dt * 30) this.splash(x - sin(w.h) * -5, z + cos(w.h) * -5, 2, 7); }
    for (const r of this.rivals) { const x = r.x - boat.x, z = r.z - boat.z; r.g.position.set(x, height(x, z) - .1, z); const a = wrap(r.h - g.wind.to - PI), sd = Math.sign(a) || 1; r.b = (r.b || 0) + (sd - (r.b || 0)) * min(1, dt * 4); r.g.rotation.set(0, -r.h, -r.b * .2, 'YXZ'); r.sail.rotation.y = r.b * boomAngle(bestTrim(a)); r.sail.scale.x = r.b || .01; }
  }
  // Rivals sail by the same rules: they have to tack upwind too.
  stepRivals(dt, wind, gates, go, pace) {
    for (const r of this.rivals) { const q = gates[r.next]; let want = r.h; if (q) { const x = q.x + cos(q.h) * r.off - r.x, z = q.z + sin(q.h) * r.off - r.z, up = wind.to + PI, to = Math.atan2(x, -z), a = wrap(to - up), lim = .86; want = to; if (abs(a) < lim) { if (abs(a) > lim - .28 && Math.sign(a) !== r.tack && a) r.tack = Math.sign(a); else if (abs(a) > .5 && Math.sign(a) !== r.tack) r.tack = Math.sign(a); want = up + r.tack * lim; } else r.tack = Math.sign(a);
        const al = (r.x - q.x) * sin(q.h) - (r.z - q.z) * cos(q.h); if (al > 0 && hypot(x, z) < 14 || hypot(x, z) < 6) { r.next++; if (!gates[r.next]) r.done = go; } }
      r.h = wrap(r.h + clamp(wrap(want - r.h), -1.1 * dt, 1.1 * dt)); const v = go > 0 ? wind.speed * polar(wrap(r.h - wind.to - PI)) * r.skill * pace : 0; r.speed += (v - r.speed) * min(1, dt * .7); r.x += sin(r.h) * r.speed * dt; r.z -= cos(r.h) * r.speed * dt; }
  }
}
