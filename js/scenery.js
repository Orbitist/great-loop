// Sky dome, water surface, and the flat "vector art" material used by everything solid.
import * as THREE from '../vendor/three.module.min.js';
import { U, SKY_GLSL } from './palettes.js';
import { WAVE_GLSL } from './waves.js';

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vD;${SKY_GLSL}
    float ridge(float a,float s){ // jagged, periodic around the compass
      float r=0.;r+=.50*abs(sin(a*3.+s));r+=.28*abs(sin(a*7.+s*2.3));r+=.16*abs(sin(a*17.+s*4.1));r+=.07*abs(sin(a*41.+s));return r;}
    void main(){
      vec3 d=normalize(vD);vec3 c=skyBase(d);
      float az=atan(d.x,-d.z),y=d.y;
      // stars
      if(n_stars>.01&&y>.02){vec2 g=vec2(az*38.,asin(y)*38.);vec2 id=floor(g);float h=hash(id);
        vec2 o=fract(g)-.5-(vec2(hash(id+3.1),hash(id+7.7))-.5)*.6;
        float r=.05+.09*fract(h*91.);float tw=.65+.35*sin(uBeat*3.14159+h*40.);
        c+=smoothstep(r,r*.35,length(o))*step(.80,h)*tw*n_stars*smoothstep(.04,.3,y)*vec3(.95,.97,1.);}
      // aurora, breathing with the music
      if(n_aurora>.01){float w=noise(vec2(az*2.+uTime*.03,uTime*.05))*.5+noise(vec2(az*5.-uTime*.05,3.))*.3;
        float b=.20+.22*w;float cur=smoothstep(b-.03,b+.03,y)*exp(-(y-b)*5.5);
        float ray=.55+.45*noise(vec2(az*46.+uTime*.25,1.));
        vec3 ac=mix(vec3(.25,1.,.72),vec3(.75,.38,1.),smoothstep(b,b+.32,y));
        c+=ac*cur*ray*n_aurora*(.34+.22*uPulse*uGroove+.25*uDrop);}
      // ringed planet opposite the sun
      {vec3 pd=normalize(vec3(-uSunDir.x,.42,-uSunDir.z));vec3 px=normalize(cross(vec3(0,1,0),pd)),py=cross(pd,px);
        if(dot(d,pd)>0.){vec2 q=vec2(dot(d,px),dot(d,py));float R=.17,r=length(q);
          vec2 e=mat2(.94,.34,-.34,.94)*q;float ring=length(vec2(e.x,e.y*4.2));
          float rg=smoothstep(.235,.24,ring)*smoothstep(.335,.33,ring)*(.55+.45*step(.282,ring)-.35*step(.275,ring)*step(ring,.285));
          float disc=smoothstep(R,R-.003,r);
          vec3 pc=mix(c_mid,c_lit,.45+.12*sin(e.y*52.));pc=mix(pc,c_top,smoothstep(-.05,.16,q.x-q.y*.6)*.75);
          c=mix(c,mix(c,c_lit,.6),rg*(e.y>0.?1.-disc:0.));c=mix(c,pc,disc*.78);c=mix(c,mix(c,c_lit,.75),rg*(e.y<=0.?1.:0.));}}
      // sun or moon, swelling on the beat
      {float a=acos(clamp(dot(d,uSunDir),-1.,1.));float r=n_sunSize*(1.+.035*uPulse*uGroove+.05*uDrop*uPulse);
        c+=c_sun*.28*smoothstep(r*2.1,r*2.06,a)*.35;c+=c_sun*.28*smoothstep(r*1.5,r*1.47,a)*.4;
        c=mix(c,c_sun,smoothstep(r,r-.003,a));}
      // long flat clouds
      {float cy=y*9.;float n=noise(vec2(az*3.+uTime*.012,cy*1.6))*.6+noise(vec2(az*9.+uTime*.02,cy*3.5))*.4;
        float band=smoothstep(.05,.14,y)*smoothstep(.55,.2,y);
        float k=smoothstep(.60,.625,n)*band,k2=smoothstep(.68,.70,n)*band;
        c=mix(c,mix(c_mid,c_lit,.45),k*.34);c=mix(c,c_lit,k2*.30);}
      // three mountain ranges that nod along
      float sunGap=1.-.72*exp(-pow((az-atan(uSunDir.x,-uSunDir.z))*1.7,2.));
      for(int i=0;i<3;i++){float f=float(i);
        float h=(.125-.036*f)*ridge(az+f*1.7,f*2.4+1.)*sunGap*(1.+(.05+.09*uDrop)*uPulse*uGroove*(i==1?-1.:1.));
        vec3 rc=mix(mix(c_low,c_mid,.35),c_ridge,.28+.24*f);rc=mix(rc,c_low,smoothstep(.055,0.,y)*.55);
        c=mix(c,rc,smoothstep(h+.0015,h-.0015,y));}
      c=mix(c,skyBase(normalize(vec3(d.x,.01,d.z))),smoothstep(.004,-.004,y)); // seen from the air, the haze meets the sea
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
}

export function makeWater() {
  // Rings that widen with distance: dense under the boat, cheap at the horizon.
  const rings = 120, seg = 112, pos = [0, 0, 0], idx = [];
  for (let i = 1; i <= rings; i++) {
    const r = 1.1 * i + 1700 * Math.pow(i / rings, 5.2);
    for (let j = 0; j < seg; j++) { const a = (j + (i & 1) * .5) / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); }
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + (j + 1) % seg, 1 + j);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) {
    const a = 1 + i * seg + j, b = 1 + i * seg + (j + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP;${WAVE_GLSL}
      void main(){vec3 p=position;p.y=wave(p.xz).x;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `precision highp float;varying vec3 vP;uniform vec2 uOrg;${SKY_GLSL}${WAVE_GLSL}
    void main(){
      vec3 w=wave(vP.xz);vec3 q=vP-uCam;float dist=length(q);vec3 V=-q/dist;
      float far=smoothstep(40.,420.,dist);
      vec3 n=normalize(vec3(-w.y*(1.-far*.85),1.,-w.z*(1.-far*.85)));
      float amp=uA[0]*1.5;
      float hh=w.x/amp;
      vec3 base=mix(c_deep,c_shallow,smoothstep(-.8,1.25,hh+.35*dot(n.xz,normalize(uSunDir.xz))));
      float fr=pow(1.-max(dot(n,V),0.),2.6);
      float b=fr*5.;fr=(floor(b)+smoothstep(.38,.62,fract(b)))/5.;     // banded, like cut paper
      vec3 R=reflect(-V,n);R.y=abs(R.y);
      vec3 c=mix(base,skyBase(normalize(R)),clamp(fr,0.,1.)*.86);
      // shimmering road to the sun
      vec2 ab=vP.xz+uOrg;vec2 sd=normalize(uSunDir.xz);vec2 wp=vec2(dot(ab,vec2(sd.y,-sd.x)),dot(ab,sd));
      float al=max(dot(normalize(q.xz),normalize(uSunDir.xz)),0.);
      float road=pow(al,mix(30.,90.,far))*smoothstep(4.,70.,dist);
      float dash=mix(noise(vec2(wp.x*.16+uTime*.1,wp.y*.95)),noise(vec2(wp.x*.05,wp.y*.17+uTime*.2)),far)+(w.x/amp)*.12;
      float gl=smoothstep(.86-.46*road,.90-.46*road,dash)*smoothstep(.02,.35,road);
      c=mix(c,c_sun,gl*(.62+.3*uPulse*uGroove));
      // foam on the crests
      float fn=noise(ab*.5+uTime*.25)*.55+noise(ab*1.6-uTime*.3)*.25;
      float fo=smoothstep(.98,1.03,hh+fn*.72-.12)*(1.-smoothstep(60.,300.,dist));
      c=mix(c,c_foam,fo*.85);
      // rings of light pushed out by the kick
      float r=length(vP.xz),fb=fract(uBeat),R0=6.+fb*62.;
      c+=mix(c_glow,c_accent,.5)*exp(-abs(r-R0)*.42)*(1.-fb)*(1.-fb)*(.10*uGroove+.42*uDrop);
      // during a drop the swell lights up along its contours
      float ct=w.x*1.15-uBeat*.5,fw=fwidth(ct)*1.2+.012;float ln=abs(fract(ct)-.5);
      c+=c_accent*smoothstep(fw+.035,fw,ln)*uDrop*(.30+.55*uWob)*(1.-smoothstep(50.,260.,dist));
      c=applyFog(c,vP);
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -5;
  return mesh;
}

// Flat two-tone shading. color.a-like extras live in aFx: x = sway to the beat, y = glow.
export function flatMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uTint: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 0 }, uFade: { value: 1 }, uCloth: { value: opts.cloth || 0 }, uFlap: { value: opts.flap || 0 } },
    side: opts.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!opts.transparent, vertexColors: true,
    vertexShader: `attribute vec2 aFx;varying vec3 vC,vW,vN;varying float vG;uniform float uBeat,uPulse,uGroove,uDrop,uFlap;
      void main(){vec3 p=position;vec4 o=vec4(0,0,0,1);mat4 M=modelMatrix;
      #ifdef USE_INSTANCING
        M=modelMatrix*instanceMatrix;
      #endif
        o=M*o;
        float k=aFx.x*(.25+.75*uGroove+.8*uDrop);
        float side=sin(uBeat*3.14159+o.x*.05);
        p.y+=uFlap*abs(p.x)*sin(uBeat*3.14159*(uFlap>.6?2.:.5)+o.z*.05+o.x*.03-abs(p.x)*.35);
        p.y*=1.+k*.07*uPulse;p.x+=k*side*.05*p.y;p.z+=k*cos(uBeat*1.5708)*.02*p.y;
        vec4 w=M*vec4(p,1.);vW=w.xyz;vC=color;
      #ifdef USE_INSTANCING_COLOR
        vC*=instanceColor;
      #endif
        vG=aFx.y;vN=mat3(M)*normal;
        gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `precision highp float;varying vec3 vC,vW,vN;varying float vG;uniform vec3 uTint;uniform float uGlow,uFade,uCloth;${SKY_GLSL}
      void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
        float l=dot(n,normalize(uSunDir+vec3(0.,.55,0.)));
        float s=smoothstep(.02,.10,l)*.62+smoothstep(.52,.60,l)*.38;s=max(s,uCloth);
        vec3 b=vC*uTint;vec3 c=b*mix(c_shade*1.28,c_lit*1.04,s);
        vec3 V=normalize(uCam-vW);c+=c_glow*.28*pow(1.-max(dot(n,V),0.),3.)*(1.-s*.5);
        float g=clamp(vG*(.75+.35*uPulse)+uGlow,0.,1.3);c=mix(c,b*1.12,g);
        c=applyFog(c,mix(vW,uCam,g*.25));
        gl_FragColor=vec4(c,uFade);}`,
  });
}

// Collects coloured primitives into one geometry, so a whole island is a single draw call.
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.f = []; this.i = []; this.col = new THREE.Color(); }
  add(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], sway = 0, glow = 0, flat = true } = {}) {
    let g = geo.index && flat ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale)));
    if (flat) g.computeVertexNormals();
    const base = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal;
    this.col.set(color);
    for (let k = 0; k < P.count; k++) {
      this.p.push(P.getX(k), P.getY(k), P.getZ(k)); this.n.push(N.getX(k), N.getY(k), N.getZ(k));
      this.c.push(this.col.r, this.col.g, this.col.b); this.f.push(sway, glow);
    }
    if (g.index) for (const k of g.index.array) this.i.push(base + k); else for (let k = 0; k < P.count; k++) this.i.push(base + k);
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aFx', new THREE.Float32BufferAttribute(this.f, 2));
    g.setIndex(this.i); return g;
  }
}

// Soft additive dot used for lanterns, lights and splashes.
let dot;
export function glowTexture() {
  if (dot) return dot;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.25, '#8c8c8c'); g.addColorStop(1, '#000'); // opaque: only ever blended additively, and Safari speckles faint alpha
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); dot = new THREE.CanvasTexture(c); return dot;
}
export const glowSprite = (color, size, opacity = .8) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size); return s;
};
