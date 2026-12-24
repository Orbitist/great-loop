// The sea. Every wave's clock is the music's beat, and the same maths runs on the CPU (floating
// the boat) and the GPU (drawing the water). Coordinates are relative to the boat, which always
// sits at the origin, so phases are accumulated as it sails.
import { U } from './palettes.js';

const TAU = Math.PI * 2;
//            wavelength, beats per cycle, amplitude, angle off the wind
const SET = [[92, 8, 1.25, 0], [49, 4, .55, .55], [31, 4, .26, -.8], [8.5, 0, 0, .3]];
const STAND = 27; // standing-wave wavelength: neighbouring peaks swap on every beat
const K = U.uK.value, PH = U.uPh.value, A = U.uA.value, ST = U.uSt.value;
export const sea = { size: 1, target: 1 };

export function updateWaves(dt, dBeat, dx, dz, windTo, m) {
  sea.size += (sea.target * (1 + .55 * m.drop + .12 * m.groove) - sea.size) * Math.min(1, dt * .8);
  for (let i = 0; i < 4; i++) {
    const [len, beats, amp, off] = SET[i], k = TAU / len, an = windTo + off;
    K[i].set(Math.sin(an) * k, -Math.cos(an) * k);
    PH[i] = (PH[i] + K[i].x * dx + K[i].y * dz - (beats ? dBeat * TAU / beats : dt * 3)) % TAU;
    A[i] = amp * sea.size;
  }
  A[3] = .05 + .2 * m.wob * m.drop;               // the bass wobble ripples the surface
  const k = TAU / STAND;
  ST.x = k;
  ST.y = (.13 + .2 * m.groove + .3 * m.drop) * Math.cos(Math.PI * m.beat) * (1 + .5 * m.pulse);
  ST.z = (ST.z + k * dx) % TAU; ST.w = (ST.w + k * dz) % TAU;
}
const shape = s => (Math.exp(s) - 1.266) * .83;
export function height(x, z, fine = false) {
  let h = 0;
  for (let i = 0; i < (fine ? 4 : 3); i++) h += A[i] * shape(Math.sin(K[i].x * x + K[i].y * z + PH[i]));
  h += ST.y * Math.cos(ST.x * x + ST.z) * Math.cos(ST.x * z + ST.w);
  return h / (1 + (x * x + z * z) / 90000);
}
export const WAVE_GLSL = /* glsl */`
uniform vec2 uK[4];uniform float uPh[4];uniform float uA[4];uniform vec4 uSt;
// returns height, dh/dx, dh/dz
vec3 wave(vec2 p){
  vec3 o=vec3(0.);
  for(int i=0;i<4;i++){float t=dot(uK[i],p)+uPh[i],s=sin(t),e=exp(s);
    o.x+=uA[i]*(e-1.266)*.83;o.yz+=uA[i]*.83*e*cos(t)*uK[i];}
  float a=uSt.x*p.x+uSt.z,b=uSt.x*p.y+uSt.w;
  o.x+=uSt.y*cos(a)*cos(b);
  o.y-=uSt.y*uSt.x*sin(a)*cos(b);o.z-=uSt.y*uSt.x*cos(a)*sin(b);
  return o/(1.+dot(p,p)/90000.);
}`;
