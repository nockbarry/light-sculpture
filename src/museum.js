// The building: rooms, openings, lamps, furniture and where every piece stands. Everything flat is a rectangle with its own patch of light map.
import { Mesh, V } from './mesh.js';
import { SCULPTURES, FINISHES } from './sculptures.js';
import { CONCEPTS } from './concepts.js';
import { MACHINES } from './machines.js';
import { FREE } from './sculptures3d.js'; import { COSMIC } from './sculptures-cosmic.js';
import { SUNLIT } from './museum-config.js';
const { add, sub, mul, cross, norm } = V, D = Math.PI/180;
export const ATLAS = 3; // rooms are packed 3 x 3 in every atlas
export const SUN = { d: norm([.42, 1, .36]), E: [30, 26.5, 21.5] };
// static materials: colour, floor pattern id, polish
export const MATS = [
  { c: [.80, .785, .755] }, { c: [.50, .47, .43], f: 1, g: .8 }, { c: [.74, .73, .71] },   // 0 hall wall, 1 hall stone floor, 2 white ceiling
  { c: [.56, .53, .52] }, { c: [.15, .145, .15], f: 2, g: 1.2 },                             // 3 north wall, 4 dark polished concrete
  { c: [.17, .18, .215] }, { c: [.07, .07, .078], f: 2, g: 1.1 }, { c: [.05, .052, .06] }, // 5 night wall, 6 night floor, 7 night ceiling
  { c: [.82, .81, .79] }, { c: [.50, .39, .28], f: 3, g: .7 }, { c: [.50, .17, .10] },      // 8 white wall, 9 oak floor, 10 terracotta wall
  { c: [.70, .69, .67] }, { c: [.40, .26, .15], f: 0 }, { c: [.03, .03, .033] }, { c: [.085, .20, .235] }, // 11 plinth, 12 oak bench, 13 black, 14 pale sea green
  { c: [.40, .115, .065] }, { c: [.17, .06, .045], f: 2, g: 1.1 }, { c: [.055, .022, .028] },  // 15 red wall, 16 red floor, 17 red ceiling
  { c: [.21, .18, .165] }, { c: [.05, .05, .058], f: 2, g: 1.1 },                              // 18 star chamber walls, 19 its floor
  { c: [.055, .05, .07] }, { c: [.05, .17, .21] }, { c: [.55, .50, .41], f: 1, g: .6 },        // 20 passage wall, 21 deep water wall, 22 sand floor
  { c: [.085, .08, .09] }, { c: [.04, .04, .046], f: 2, g: 1.3 },                             // 23 void wall, 24 void floor
];
export const ROOMS = [
  { id: 'hall', name: 'The Hall', x: [-8, 8], z: [-8, 8], h: 8, wall: 0, floor: 1, ceil: 2, exposure: .7 },
  { id: 'north', name: 'North Gallery', x: [-12, 12], z: [-18.6, -8.5], h: 4.9, wall: 3, floor: 4, ceil: 2, exposure: .82 },
  { id: 'west', name: 'Night Gallery', x: [-19, -8.5], z: [-8, 8], h: 4.5, wall: 5, floor: 6, ceil: 7, exposure: 1.9 },
  { id: 'east', name: 'White Gallery', x: [8.5, 19], z: [-8, 8], h: 4.5, wall: 8, floor: 9, ceil: 2, exposure: .5 },
  { id: 'red', name: 'The Red Room', x: [-9, 9], z: [8.5, 26.5], h: 9, wall: 15, floor: 16, ceil: 17, exposure: 1.05 },
  { id: 'star', name: 'The Star Chamber', x: [-21.5, -9.5], z: [8.5, 20.5], h: 7.8, wall: 18, floor: 19, ceil: 18, exposure: .72 },
  { id: 'passage', name: 'The Passage', x: [9.5, 31.5], z: [8.9, 16.1], h: 5.2, wall: 20, floor: 19, ceil: 20, exposure: .85, bounces: 3, walk: [10, 31, 11.35, 13.65] },
  { id: 'deep', name: 'The Deep', x: [32, 48], z: [5.5, 19.5], h: 8, wall: 21, floor: 22, ceil: 21, exposure: .8 },
  { id: 'void', name: 'The Void', x: [-9, 9], z: [27, 41], h: 7.2, wall: 23, floor: 24, ceil: 23, exposure: 1.7 },
]; ROOMS.forEach((r, i) => r.sun = SUNLIT.includes(i));
// the opening each room is entered by, and the room on its other side
export const DOORS = [null, { from: 0, x: 0, z: -8.25, ax: 'z' }, { from: 0, x: -8.25, z: 0, ax: 'x' }, { from: 0, x: 8.25, z: 0, ax: 'x' }, { from: 0, x: 0, z: 8.25, ax: 'z' }, { from: 4, x: -9.25, z: 12.5, ax: 'x' }, { from: 4, x: 9.25, z: 12.5, ax: 'x' }, { from: 6, x: 31.75, z: 12.5, ax: 'x' }, { from: 4, x: 0, z: 26.75, ax: 'z' }];
export const nextTo = r => DOORS.flatMap((d, i) => d && i === r ? [d.from] : d && d.from === r ? [i] : []);
export const doorOf = (a, b) => DOORS[a]?.from === b ? DOORS[a] : DOORS[b];
// rooms worth drawing from room r: the neighbours, and those straight on through two doors in line
export const inSight = ROOMS.map((_, r) => { const S = new Set([r]); for (const a of nextTo(r)) { S.add(a); const d = doorOf(r, a); for (const b of nextTo(a)) { const e = doorOf(a, b), o = d.ax === 'x' ? 'z' : 'x'; if (b !== r && e.ax === d.ax && Math.abs(e[o]-d[o]) < 2) S.add(b); } } return [...S]; });
const DW = 2.1, DH = 3.3; // doorway half width, height

export const SKY = { hall: [-4.4, 4.4, -4.4, 4.4, 1.1], north: [-11.2, 11.2, -17.9, -16.7, .9], deep: [33.7, 46.3, 7.6, 17.4, 1.1] }; // skylights: x, z, depth of the shaft
export function building() {
  const R = [], rect = (room, mat, o, u, v) => R.push({ room, mat, o, u, v }); // front side is u x v
  const holes = (a0, a1, b0, b1, hs) => { const A = [...new Set([a0, a1, ...hs.flatMap(h => [h[0], h[1]])])].sort((x, y) => x-y), B = [...new Set([b0, b1, ...hs.flatMap(h => [h[2], h[3]])])].sort((x, y) => x-y), out = [];
    for (let i = 0; i+1 < A.length; i++) { let open = null; for (let j = 0; j+1 < B.length; j++) { const x = (A[i]+A[i+1])/2, y = (B[j]+B[j+1])/2; if (hs.some(h => x > h[0] && x < h[1] && y > h[2] && y < h[3])) { open = null; continue; } if (open) open[3] = B[j+1]; else out.push(open = [A[i], A[i+1], B[j], B[j+1]]); } } return out; };
  const box = (room, mat, c, h, faces = 'xXYzZ') => { const [x, y, z] = c, [a, b, d] = h;
    if (faces.includes('X')) rect(room, mat, [x+a, y-b, z+d], [0, 0, -2*d], [0, 2*b, 0]); if (faces.includes('x')) rect(room, mat, [x-a, y-b, z-d], [0, 0, 2*d], [0, 2*b, 0]);
    if (faces.includes('Y')) rect(room, mat, [x-a, y+b, z+d], [2*a, 0, 0], [0, 0, -2*d]); if (faces.includes('y')) rect(room, mat, [x-a, y-b, z-d], [2*a, 0, 0], [0, 0, 2*d]);
    if (faces.includes('Z')) rect(room, mat, [x-a, y-b, z+d], [2*a, 0, 0], [0, 2*b, 0]); if (faces.includes('z')) rect(room, mat, [x+a, y-b, z-d], [-2*a, 0, 0], [0, 2*b, 0]); };
  const sky = SKY, portals = [];
  ROOMS.forEach((r, i) => {
    const [x0, x1] = r.x, [z0, z1] = r.z, S = sky[r.id], open = (ax, at) => DOORS.flatMap((d, k) => d && (k === i || d.from === i) && d.ax === ax && Math.abs(d[ax]-at) < .3 ? [d[ax === 'x' ? 'z' : 'x']] : []).map(c => [c-DW, c+DW, 0, DH]);
    rect(i, r.floor, [x0, 0, z1], [x1-x0, 0, 0], [0, 0, z0-z1]);
    for (const [a, b, p, q] of holes(x0, x1, z0, z1, S ? [S] : [])) rect(i, r.ceil, [a, r.h, p], [b-a, 0, 0], [0, 0, q-p]);
    const west = r.id === 'east' ? 10 : r.wall;
    for (const [a, b, p, q] of holes(x0, x1, 0, r.h, open('z', z0))) rect(i, i ? r.wall : 14, [a, p, z0], [b-a, 0, 0], [0, q-p, 0]);
    for (const [a, b, p, q] of holes(x0, x1, 0, r.h, open('z', z1))) rect(i, i ? r.wall : 14, [b, p, z1], [a-b, 0, 0], [0, q-p, 0]);
    for (const [a, b, p, q] of holes(z0, z1, 0, r.h, open('x', x0))) rect(i, west, [x0, p, b], [0, 0, a-b], [0, q-p, 0]);
    for (const [a, b, p, q] of holes(z0, z1, 0, r.h, open('x', x1))) rect(i, r.wall, [x1, p, a], [0, 0, b-a], [0, q-p, 0]);
    if (S) { const [a, b, p, q, k] = S, h = r.h; // light well and glazing bars
      rect(i, 2, [a, h, q], [0, 0, p-q], [0, k, 0]); rect(i, 2, [b, h, p], [0, 0, q-p], [0, k, 0]); rect(i, 2, [a, h, p], [b-a, 0, 0], [0, k, 0]); rect(i, 2, [b, h, q], [a-b, 0, 0], [0, k, 0]);
      const [nx, nz] = { hall: [5, 5], north: [14, 1], deep: [16, 1] }[r.id]; for (let j = 1; j < nx; j++) box(i, 2, [a+(b-a)*j/nx, h+k*.62, (p+q)/2], [.055, k*.3, (q-p)/2], 'xXy'); for (let j = 1; j < nz; j++) box(i, 2, [(a+b)/2, h+k*.62, p+(q-p)*j/nz], [(b-a)/2, k*.3-.002, .055], 'zZy');
      portals.push({ room: i, kind: 1, p: [(a+b)/2, h+k, (p+q)/2], n: [0, -1, 0], u: [(b-a)/2, 0, 0], v: [0, 0, (q-p)/2], a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0] }); }
  });
  // door linings, half a metre deep
  const lin = (i, ax, a, b, c) => { const m = 13, L = b-a, p = c-DW, q = c+DW; if (ax === 'z') { rect(i, m, [p, 0, b], [0, 0, -L], [0, DH, 0]); rect(i, m, [q, 0, a], [0, 0, L], [0, DH, 0]); rect(i, m, [p, DH, a], [2*DW, 0, 0], [0, 0, L]); rect(i, m, [p, 0, b], [2*DW, 0, 0], [0, 0, -L]); }
    else { rect(i, m, [a, 0, p], [L, 0, 0], [0, DH, 0]); rect(i, m, [b, 0, q], [-L, 0, 0], [0, DH, 0]); rect(i, m, [a, DH, p], [L, 0, 0], [0, 0, 2*DW]); rect(i, m, [a, 0, q], [L, 0, 0], [0, 0, -2*DW]); } };
  DOORS.forEach((d, i) => d && lin(i, d.ax, d[d.ax]-.25, d[d.ax]+.25, d[d.ax === 'x' ? 'z' : 'x']));
  for (const p of PLACE) if (p.plinth) box(p.room, p.room === 2 || p.room > 3 ? 13 : 11, [p.at[0], p.plinth[1]/2, p.at[2]], [p.plinth[0], p.plinth[1]/2, p.plinth[0]]);
  const bench = (i, x, z, long) => { const [a, d] = long === 'x' ? [1.1, .24] : [.24, 1.1]; box(i, 12, [x, .43, z], [a, .035, d], 'xXyYzZ'); for (const s of [-1, 1]) box(i, 13, long === 'x' ? [x+s*.85, .1975, z] : [x, .1975, z+s*.85], long === 'x' ? [.03, .1975, .2] : [.2, .1975, .03], 'xXzZ'); };
  bench(1, -6, -13, 'x'); bench(1, 6, -13, 'x'); bench(3, 13.4, -2.6, 'z'); bench(3, 13.4, 2.6, 'z'); bench(2, -11.4, 5.2, 'z'); bench(0, -4.6, 7.2, 'x'); bench(4, -6.6, 24.6, 'x'); bench(4, 6.6, 24.6, 'x'); bench(5, -20.6, 14.5, 'z'); bench(7, 46.9, 12.5, 'z'); bench(8, -5.4, 28.2, 'x');
  const pan = (room, p, n, hw, hh, a, b, c) => { const u = norm(cross([0, 1, 0], n)); portals.push({ room, kind: 0, p, n, u: mul(u, hw), v: [0, hh, 0], a, b, c }); };
  const G = [[.10, .20, .85], [1.7, .42, .62], [3.3, 1.35, .22]]; pan(1, [-7.1, 2.15, -8.53], [0, 0, -1], 4.6, 1.75, ...G); pan(1, [7.1, 2.15, -8.53], [0, 0, -1], 4.6, 1.75, ...G);
  const N = [[.02, .06, .22], [.09, .12, .38], [.42, .20, .26]]; pan(2, [-8.53, 2.0, -5.1], [-1, 0, 0], 2.6, 1.3, ...N); pan(2, [-8.53, 2.0, 5.1], [-1, 0, 0], 2.6, 1.3, ...N);
  const W = [9.5, 9.6, 9.8]; for (const x of [12.1, 15.4]) portals.push({ room: 3, kind: 0, p: [x, 4.47, 0], n: [0, -1, 0], u: [.32, 0, 0], v: [0, 0, 6], a: W, b: W, c: W });
  // a Martian dusk along the foot of the red walls; cold and warm light either side of the passage
  const H = [[.16, .028, .035], [1.5, .36, .17], [6.2, 2.3, .62]]; pan(4, [-8.97, 1.25, 20.6], [1, 0, 0], 5.2, 1.1, ...H); pan(4, [8.97, 1.25, 20.6], [-1, 0, 0], 5.2, 1.1, ...H); pan(4, [-5.6, 1.25, 26.47], [0, 0, -1], 3.0, 1.1, ...H); pan(4, [5.6, 1.25, 26.47], [0, 0, -1], 3.0, 1.1, ...H);
  pan(6, [20.5, 2.35, 8.93], [0, 0, 1], 10.2, 1.15, [.10, .35, 1.9], [.35, .95, 2.4], [.9, 1.9, 2.6]); pan(6, [20.5, 2.35, 16.07], [0, 0, -1], 10.2, 1.15, [2.2, .16, .42], [2.7, .62, .26], [3.0, 1.5, .42]);
  const E = [[.05, .03, .06], [.62, .22, .10], [2.8, 1.1, .34]], B = [[.03, .03, .09], [.12, .13, .5], [.4, .5, 1.6]]; pan(8, [0, .42, 40.97], [0, 0, -1], 8.6, .32, ...E); pan(8, [-8.97, .42, 34], [1, 0, 0], 6.6, .32, ...B); pan(8, [8.97, .42, 34], [-1, 0, 0], 6.6, .32, ...B);
  pack(R); return { rects: R, glows: portals };
}
// Shelf-pack each room's rectangles into its own square; T = light map texels per room side
export const T = 512;
function pack(R) {
  for (let room = 0; room < ROOMS.length; room++) { const L = R.filter(r => r.room === room).map(r => { const w = Math.hypot(...r.u), h = Math.hypot(...r.v); return { r, w, h }; }); let lo = 2, hi = 60, best;
    for (let k = 0; k < 24; k++) { const d = (lo+hi)/2, S = L.map(e => ({ e, a: Math.max(2, Math.ceil(e.w*d)), b: Math.max(2, Math.ceil(e.h*d)) })).map(s => s.b > s.a ? { ...s, a: s.b, b: s.a, flip: true } : s).sort((p, q) => q.b-p.b); let x = 3, y = 3, row = 0, ok = true;
      for (const s of S) { if (x+s.a+3 > T) { x = 3; y += row+4; row = 0; } if (s.a+6 > T || y+s.b+3 > T) { ok = false; break; } s.x = x; s.y = y; x += s.a+4; row = Math.max(row, s.b); } if (ok) { lo = d; best = S; } else hi = d; }
    const ox = room%ATLAS*T, oy = (room/ATLAS|0)*T; for (const s of best) Object.assign(s.e.r, { px: [ox+s.x, oy+s.y, s.a, s.b], flip: !!s.flip }); ROOMS[room].density = lo; }
}
export const chartUV = (r, s, t) => { if (r.flip) [s, t] = [t, s]; const [x, y, w, h] = r.px, k = 1/(T*ATLAS); return [(x+.5+s*(w-1))*k, (y+.5+t*(h-1))*k]; };

// ---------- pieces ----------
const F = (id, room, x, z, extra) => ({ id, room, free: [...FREE, ...COSMIC].find(f => f.id === id), at: [x, 0, z], ...extra });
const W = (id, room, x, z, n, extra) => ({ id, room, wall: [...MACHINES, ...CONCEPTS, ...SCULPTURES].find(s => s.id === id), at: [x, 1.7, z], n, ...extra });
const ICE = [.86, .93, 1];
export const PLACE = [
  F('murmuration', 0, 0, 0, { reach: 9, lamps: [], see: [2.6, 6.9], look: 4.3 }), F('cyclone', 0, -5, -4.6, { plinth: [.75, .16], lamps: [[-6.9, 7.8, -2.6, 260, 13]], see: [-1.5, -1.2], look: 2.6 }), F('gyre', 0, 5, -4.4, { plinth: [.8, .16], lamps: [[6.9, 7.8, -2.4, 220, 15]], see: [2.0, -.9], look: 2.1 }), F('trefoil', 0, 4.7, 4.5, { plinth: [.8, .16], lamps: [[6.8, 7.8, 6.6, 240, 15]], see: [1.2, 3.4], look: 2.0 }),
  W('aurora', 1, -9.7, -18.6, [0, 0, 1], { accent: 'Gold' }), W('eclipse', 1, -5.9, -18.6, [0, 0, 1], { accent: 'Gold' }), W('vertebra', 1, -2.4, -18.6, [0, 0, 1], { finish: 'Silver', accent: 'Copper' }), W('reed', 1, .5, -18.6, [0, 0, 1], { accent: 'Gold' }), W('enso', 1, 4.0, -18.6, [0, 0, 1], {}), W('helia', 1, 8.3, -18.6, [0, 0, 1], { accent: 'Gold' }),
  W('apparition', 2, -19, 4.5, [1, 0, 0], { key: [.9, 1.75, 3.3, 250, 15.5] }), W('syzygy', 2, -19, .6, [1, 0, 0], { key: [-1.1, 2.55, 3.4, 150, 13] }), W('mercury', 2, -19, -4, [1, 0, 0], { key: [-1.0, 2.55, 3.4, 150, 16] }), W('bloom', 2, -13.6, -8, [0, 0, 1], { key: [-1.1, 2.55, 3.3, 150, 14] }), F('dahlia', 2, -13.7, -1.6, { plinth: [.45, .45], lamps: [[-11.9, 4.3, -3.6, 210, 21], [-11.6, 4.3, .8, 190, 21], [-16.2, 4.3, -.6, 90, 21]], see: [-10.9, .6], look: 1.9 }),
  W('undertow', 3, 19, -4.9, [-1, 0, 0], {}), W('array', 3, 19, 0, [-1, 0, 0], { finish: 'Gold' }), W('shoal', 3, 19, 4.9, [-1, 0, 0], {}), W('swell', 3, 13.8, -8, [0, 0, 1], { finish: 'Copper' }), W('corona', 3, 13.8, 8, [0, 0, -1], { accent: 'Copper' }),
  F('horologium', 4, 0, 17.5, { keep: 4.5, reach: 11, lamps: [[-6.2, 8.7, 10.6, 760, 27, ICE], [6.2, 8.7, 10.6, 760, 27, ICE], [0, 8.8, 25.4, 700, 29, ICE]], see: [.3, 9.6], look: 4.4 }),
  F('dyson', 5, -15.5, 14.5, { keep: 1.3, star: [0, 3.9, 0, 330], see: [-10.6, 13.0], look: 3.7 }),
  F('threshold', 6, 20.5, 12.5, { reach: 12.5, see: [10.4, 12.5], look: 1.75 }),
  F('leviathan', 7, 40, 12.5, { lamps: [[33.2, 7.6, 6.8, 150, 34, ICE]], see: [34.2, 16.6], look: 5.0 }), F('chimera', 7, 40, 12.5, { keep: 1.9, plinth: [.55, .14], lamps: [[46.6, 7.4, 18.0, 190, 16]], see: [36.0, 11.2], look: 2.35 }),
  F('horizon', 8, 0, 35.2, { lamps: [[-6.8, 6.9, 29.0, 520, 23, [1, .74, .46]], [7.4, 6.9, 39.4, 420, 24, [1, .80, .55]], [-7.6, .5, 39.6, 260, 26, [1, .5, .26]]], see: [1.0, 29.2], look: 3.3 }), F('tesseract', 8, 6.2, 30.2, { keep: 1.35, plinth: [.42, .12], lamps: [[3.4, 6.9, 28.0, 210, 15, ICE]], see: [3.6, 28.4], look: 2.2 }),
];
const WALLKEY = { 1: [-1.2, 2.95, 3.3, 95, 21], 3: [-1.3, 2.6, 3.0, 62, 25] };
const DARK = [{ c: [.03, .03, .033], kind: 0 }, 0, 0, { c: [.018, .018, .02], kind: 0 }, { c: [.045, .045, .05], kind: 0 }, { c: [.62, .045, .03], kind: 0 }, { c: [30, 21, 11], kind: 4 }, { c: [.035, .035, .04], kind: 1 }, { c: [.022, .022, .024], kind: 0 }, { c: [.022, .022, .024], kind: 0 }, { c: [.022, .022, .024], kind: 0 }, { c: [.1, .1, .11], kind: 0 }, { c: [.2, .2, .2], kind: 0 }, { c: [40, 36, 30], kind: 4 }];

export function pieces() {
  const L = [], out = PLACE.map(p => {
    const src = p.free || p.wall, fin = p.finish || p.free?.finish || 'Silver', mats = DARK.slice(); mats[1] = FINISHES[fin]; if (p.free?.glow) mats[6] = { c: p.free.glow, kind: 4 }; mats[2] = FINISHES[p.accent || src.accent || src.reverse || fin]; const lamps = [];
    if (p.free) { for (const [x, y, z, I, cone, tint, to] of p.lamps || []) lamps.push(lamp(p.room, [x, y, z], to || [p.at[0], p.look, p.at[2]], I, cone, tint));
      if (p.star) lamps.push(Object.assign(lamp(p.room, add(p.at, p.star), p.at, p.star[3], 30, [1, .70, .40]), { c0: -1.5, c1: -2, rad: .2 }));
      return { ...p, name: src.name, blurb: src.blurb, mats, lamps, view: { eye: [p.see[0], 1.62, p.see[1]], at: [p.at[0], p.look, p.at[2]] }, build: (m, t) => { src.build(m, t); shift(m, p.at); } }; }
    const n = p.n, x = cross([0, 1, 0], n), W = q => [p.at[0]+x[0]*q[0]+n[0]*q[2], p.at[1]+q[1], p.at[2]+x[2]*q[0]+n[2]*q[2]], key = p.key || WALLKEY[p.room]; lamps.push(lamp(p.room, W(key), W([0, 0, .08]), key[3], key[4]));
    const P = Object.fromEntries(src.params.map(q => [q.key, q.value])); if (p.set) Object.assign(P, p.set);
    const ctx = { light: key.slice(0, 3), target: [-key[0]*.6, .1, 5.2], view: { mirrors: 'Shown', explode: 0, flaw: .35, lod: .3, wall: true, fast: true } }, eye = W([.5, 0, 3.7]);
    return { ...p, name: src.name, blurb: src.blurb.split(' Idea for the drive')[0], mats, lamps, view: { eye: [eye[0], 1.62, eye[2]], at: W([0, .06, 0]) },
      build: (m, t) => { src.build(m, P, t, ctx); const d = m.d, nx = x[0], nz = x[2], zx = n[0], zz = n[2]; for (let i = 0, o = 0; i < m.n; i++) for (let v = 0; v < 6; v++, o += 3) { const a = d[o], c = d[o+2]; d[o] = nx*a+zx*c; d[o+2] = nz*a+zz*c; if (v < 3) { d[o] += p.at[0]; d[o+1] += p.at[1]; d[o+2] += p.at[2]; } } } };
  });
  function lamp(room, p, at, I, cone, tint = [1, .93, .82]) { const l = { room, p, n: norm(sub(at, p)), I: mul(tint, I), rad: 0, c0: Math.cos(cone*.7*D), c1: Math.cos(cone*D) }; L.push(l); return l; }
  // ordinary track lights that only wash the walls
  for (const z of [-2.6, 2.6]) lamp(3, [11.6, 4.3, z], [8.6, 1.6, z*1.9], 40, 32);
  L.sort((a, b) => a.room-b.room);
  ROOMS.forEach((r, i) => { // lamp housings, one still object per room
    const own = L.filter(l => l.room === i && !l.rad), m = new Mesh(); if (r.id === 'red') for (let k = 0; k < 150; k++) { const h = q => { const v = Math.sin(k*91.7+q*37.3)*43758.5; return v-Math.floor(v); }, x = -8.7+17.4*h(1), z = 8.8+17.4*h(2), a = .008+.016*h(3)**3; m.flat([[x-a, 8.985, z], [x, 8.985, z-a], [x+a, 8.985, z], [x, 8.985, z+a]].reverse(), 13, 13); } // stars
    for (const l of own) { const b = add(l.p, mul(l.n, -.02)), e = add(l.p, mul(l.n, -.24)), c = add(l.p, mul(l.n, -.012)); m.tube(e, b, .055, 4, 12); m.tube(add(l.p, mul(l.n, -.13)), [b[0]-l.n[0]*.1, r.h, b[2]-l.n[2]*.1], .01, 4, 5);
      const u = norm(cross(l.n, [0, 1, .01])), v = cross(l.n, u); for (let k = 0; k < 12; k++) { const f = a => add(c, add(mul(u, .042*Math.cos(a)), mul(v, .042*Math.sin(a)))); m.tri(c, f(k/12*2*Math.PI), f((k+1)/12*2*Math.PI), l.n, l.n, l.n, 13); } }
    if (m.n) out.push({ id: 'lamps-'+r.id, room: i, still: true, mats: DARK.slice(), lamps: [], build: q => { q.d = m.d; q.mat = m.mat; q.n = m.n; } }); });
  for (const o of out) o.mats = o.mats.map(x => x || DARK[0]);
  return { list: out, lamps: L };
}
function shift(m, o) { const d = m.d; for (let i = 0; i < m.n; i++) for (let v = 0; v < 9; v += 3) { d[i*18+v] += o[0]; d[i*18+v+1] += o[1]; d[i*18+v+2] += o[2]; } }
