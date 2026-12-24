// Nine places on a looping three-by-three chart, each with its own islands, skies, songs and weather of lights.
// `at` is the square on the chart; the world wraps, so every place has neighbours on all sides.
export const CELL = 1200, LOOP = CELL * 3;
export const REALMS = [
  { id: 'frost',   name: 'Frost Choir',    at: [-1, -1], kinds: ['choir', 'iceberg', 'icearch', 'crystals', 'iceberg'], skies: ['polar', 'moon'], songs: ['frost', 'moon', 'halo'], motes: ['#eaffff', 1.5, -1.3, 1] },
  { id: 'cloud',   name: 'Cloud Isles',    at: [0, -1],  kinds: ['skyisle', 'skyisle', 'windmills', 'skyisle', 'skyisle'], skies: ['dawn', 'blossom'], songs: ['dawn', 'skylark', 'halo'], motes: ['#ffffff', 1.2, .5, 1.6] },
  { id: 'petal',   name: 'Petal Sea',      at: [1, -1],  kinds: ['blossom', 'torii', 'pagoda', 'temple', 'blossom'], skies: ['blossom', 'violet'], songs: ['petals', 'violet', 'starfall'], motes: ['#ffc2d8', 2.3, -1.6, 2.2] },
  { id: 'coral',   name: 'Coral Crown',    at: [-1, 0],  kinds: ['shell', 'coral', 'anemone', 'coral', 'palms'], skies: ['lagoon', 'twilight'], songs: ['coral', 'lagoon', 'twilight'], motes: ['#c9fff2', 1.5, 1.1, .8] },
  { id: 'home',    name: 'Home Waters',    at: [0, 0],   kinds: ['lighthouse', 'palms', 'arch', 'windmills', 'temple', 'mushrooms'], skies: ['golden', 'lagoon', 'violet'], songs: ['golden', 'lagoon', 'starfall'], motes: ['#ffe9b8', 1.1, .3, .8] },
  { id: 'lantern', name: 'Lantern Bay',    at: [1, 0],   kinds: ['wheel', 'stilts', 'lanternTree', 'stilts', 'arch'], skies: ['violet', 'ember'], songs: ['lanterns', 'golden', 'petals'], motes: ['#ffd98a', 1.7, 1.2, .8] },
  { id: 'glow',    name: 'Glowcap Deep',   at: [-1, 1],  kinds: ['glowcaps', 'lotusPool', 'mushrooms', 'glowcaps', 'lotusPool'], skies: ['twilight', 'moon'], songs: ['glowcap', 'twilight', 'coral'], motes: ['#b9ffd0', 1.9, .5, 1.8] },
  { id: 'giants',  name: 'Giants’ Dance',  at: [0, 1],   kinds: ['giant', 'organ', 'giant', 'spires', 'organ', 'giant'], skies: ['ember', 'dawn'], songs: ['giants', 'updraft', 'lanterns'], motes: ['#ffd0a8', 1.2, .6, 1] },
  { id: 'dunes',   name: 'Starfall Dunes', at: [1, 1],   kinds: ['star', 'dunes', 'orbs', 'dunes', 'palms'], skies: ['golden', 'moon', 'ember'], songs: ['starfall', 'moon', 'updraft'], motes: ['#fff0b0', 2, -2.2, .7] },
];
export const realm = id => REALMS.find(r => r.id === id);
export const FLYING = ['skylark', 'updraft', 'halo', 'starfall'];
