// Every world is a palette plus a song. Colours are raw screen hex (no colour management).
import * as THREE from '../vendor/three.module.min.js';

export const PALETTES = {
  golden:   { name: 'Golden hour',  top: '#33407f', mid: '#e0628c', low: '#ffb970', sun: '#fff3cf', glow: '#ff8a55', deep: '#4b3a86', shallow: '#f58a80', foam: '#fff0dc', lit: '#ffe6bd', shade: '#7b5096', ridge: '#8f4f8c', accent: '#ffd166', sunEl: .13, sunSize: .115, stars: .12, aurora: 0, song: 'golden' },
  violet:   { name: 'Violet dusk',  top: '#1c1c5c', mid: '#8a3fa6', low: '#ff7f9f', sun: '#ffe0d2', glow: '#ff5e8e', deep: '#2b2370', shallow: '#c2569f', foam: '#ffd9ea', lit: '#ffc7cf', shade: '#533690', ridge: '#5b2f86', accent: '#7df9ff', sunEl: .07, sunSize: .135, stars: .45, aurora: .15, song: 'violet' },
  twilight: { name: 'Blue twilight', top: '#0b1650', mid: '#2a62b0', low: '#8ff0d4', sun: '#f3fff0', glow: '#58e6c8', deep: '#0f2766', shallow: '#38a7b5', foam: '#dcfff4', lit: '#c4f5e6', shade: '#2d4c94', ridge: '#225089', accent: '#ff8fc7', sunEl: .05, sunSize: .085, stars: .75, aurora: .75, song: 'twilight' },
  moon:     { name: 'Moonlight',    top: '#050a2a', mid: '#1a2f7a', low: '#5e8fd8', sun: '#f6f8ff', glow: '#8db4ff', deep: '#0a154a', shallow: '#3a68b8', foam: '#e3eeff', lit: '#c3d6ff', shade: '#28397f', ridge: '#1e3575', accent: '#c6a4ff', sunEl: .27, sunSize: .15, stars: 1, aurora: 1, song: 'moon' },
  dawn:     { name: 'First dawn',   top: '#3f78c4', mid: '#f29dc0', low: '#ffe0a3', sun: '#fffbe6', glow: '#ffc27a', deep: '#2f6fa8', shallow: '#7fd6cf', foam: '#ffffff', lit: '#fff0cf', shade: '#8a7ec0', ridge: '#a583bd', accent: '#ff7a8a', sunEl: .17, sunSize: .1, stars: 0, aurora: 0, song: 'dawn' },
  lagoon:   { name: 'Clear lagoon', top: '#1f5fa8', mid: '#58c3cc', low: '#ffe3b5', sun: '#fffbe0', glow: '#ffd08a', deep: '#14638f', shallow: '#5fe3c4', foam: '#ffffff', lit: '#fff3d6', shade: '#4a78b8', ridge: '#4a95b5', accent: '#ff8f7a', sunEl: .16, sunSize: .1, stars: 0, aurora: 0, song: 'lagoon' },
  blossom:  { name: 'Blossom haze', top: '#6459bd', mid: '#f29ac6', low: '#ffdccb', sun: '#fff8f0', glow: '#ff9fb0', deep: '#66509f', shallow: '#f3a6c4', foam: '#fff6f8', lit: '#ffebe4', shade: '#9068b8', ridge: '#a873b5', accent: '#fff07a', sunEl: .12, sunSize: .125, stars: .08, aurora: 0, song: 'petals' },
  polar:    { name: 'Polar glow',   top: '#061a3a', mid: '#12696e', low: '#a8f0d0', sun: '#f4fff8', glow: '#7cffd0', deep: '#082f50', shallow: '#3fb0a8', foam: '#eafffa', lit: '#d4fff0', shade: '#2a5f86', ridge: '#1d5f74', accent: '#ffb3e6', sunEl: .06, sunSize: .09, stars: .9, aurora: 1.1, song: 'frost' },
  ember:    { name: 'Ember sky',    top: '#3a1250', mid: '#cf4164', low: '#ffa852', sun: '#fff0b8', glow: '#ff6a3c', deep: '#48205f', shallow: '#ee6d5c', foam: '#ffe6c8', lit: '#ffdfa8', shade: '#6e3580', ridge: '#7c3370', accent: '#7df0d8', sunEl: .09, sunSize: .15, stars: .3, aurora: 0, song: 'lanterns' },
};
export const CYCLE = ['golden', 'violet', 'twilight', 'moon', 'dawn', 'lagoon', 'blossom', 'polar', 'ember'];
const COLS = ['top', 'mid', 'low', 'sun', 'glow', 'deep', 'shallow', 'foam', 'lit', 'shade', 'ridge', 'accent'];
const NUMS = ['sunEl', 'sunSize', 'stars', 'aurora'];

// Uniforms shared by reference across every material in the game.
const v = x => ({ value: x });
export const U = {
  uBeat: v(0), uTime: v(0), uPulse: v(0), uSnare: v(0), uDrop: v(0), uGroove: v(0), uWob: v(0), uFog: v(620),
  uSunDir: v(new THREE.Vector3(0, .1, -1)), uCam: v(new THREE.Vector3()),
  uK: v([0, 1, 2, 3].map(() => new THREE.Vector2())), uPh: v([0, 0, 0, 0]), uA: v([0, 0, 0, 0]),
  uOrg: v(new THREE.Vector2()), // where the boat is, so surface texture stays put
  uSt: v(new THREE.Vector4()), // standing wave: k, amplitude now, phase x, phase z
};
for (const c of COLS) U['c_' + c] = v(new THREE.Color());
for (const n of NUMS) U['n_' + n] = v(0);

let from = 'golden', to = 'golden', t = 1, dur = 1;
const a = new THREE.Color(), b = new THREE.Color();
export const paletteName = () => to;
export function setPalette(name, seconds = 6) {
  if (name === to && t >= 1) return;
  from = to; to = name; t = seconds ? 0 : 1; dur = seconds || 1;
  updatePalette(0);
}
export function updatePalette(dt) {
  t = Math.min(1, t + dt / dur);
  const e = t * t * (3 - 2 * t), A = PALETTES[from], B = PALETTES[to];
  for (const c of COLS) U['c_' + c].value.copy(a.set(A[c])).lerp(b.set(B[c]), e);
  for (const n of NUMS) U['n_' + n].value = A[n] + (B[n] - A[n]) * e;
  const el = U.n_sunEl.value, az = SUN_AZ;
  U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}
export const SUN_AZ = .32; // compass heading of the sun; the ringed planet hangs opposite

export const SKY_GLSL = /* glsl */`
uniform vec3 c_top,c_mid,c_low,c_sun,c_glow,c_deep,c_shallow,c_foam,c_lit,c_shade,c_ridge,c_accent;
uniform float n_sunEl,n_sunSize,n_stars,n_aurora,uBeat,uTime,uPulse,uSnare,uDrop,uGroove,uWob,uFog;
uniform vec3 uSunDir,uCam;
vec3 skyBase(vec3 d){
  float y=max(d.y,0.);
  vec3 c=mix(c_low,c_mid,smoothstep(0.,.26,y));
  c=mix(c,c_top,smoothstep(.14,.72,y));
  float s=max(dot(d,uSunDir),0.);
  c=mix(c,c_glow,.55*pow(s,7.)*(1.-smoothstep(.0,.6,y)));
  c+=c_glow*(.30+.10*uPulse*uGroove)*pow(s,42.);
  return c;
}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 applyFog(vec3 c,vec3 wp){
  vec3 q=wp-uCam;float d=length(q);
  float f=1.-exp(-pow(d/uFog,1.6));
  vec3 h=skyBase(normalize(vec3(q.x,max(q.y,0.)*.6+.01,q.z)));
  return mix(c,h,clamp(f,0.,1.));
}`;
