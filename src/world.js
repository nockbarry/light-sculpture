// Room, furniture, lamps and lighting presets. Room: 7 x 3.7 x 7 m, art hangs on the z=0 wall.
import { V } from './mesh.js';
const { add, sub, mul, cross, norm } = V;
export const ROOM = { min: [-3.5, 0, 0], max: [3.5, 3.7, 7] };
export const CENTER = [0, 1.7, 0];

const lerpAxes = n => { const u = norm(cross([0, 1, 0], n)); return [u, cross(n, u)]; };
// Spot lamp. intensity in candela-ish units (E = I/d^2). gate:[w,h] half size in metres at the target = framing projector; otherwise cone in degrees.
export function spot(pos, target, { I = 60, color = [1, .93, .82], r = .022, gate, cone = 24, soft = .03 }) {
  const n = norm(sub(target, pos)), [u, v] = lerpAxes(n), L = mul(color, I/(Math.PI*r*r)), c = a => Math.cos(a*Math.PI/180);
  return { p: pos, n, u: mul(u, r), v: mul(v, r), a: L, b: L, c: L, k: gate ? (gate[2] === 'wash' ? [2, gate[0]*.72, gate[1]*.8, -Math.min(.62, gate[0]*.8)] : [2, gate[0], gate[1], gate[2] ? -soft : soft]) : [1, c(cone*.72), c(cone), 0], lamp: true };
}
// Glowing rectangle; a/b/c = top/middle/bottom radiance
export const glow = (p, n, hw, hh, a, b = a, c = b, up) => { let [u, v] = lerpAxes(n); if (up) { v = up; u = cross(v, n); } return { p, n, u: mul(u, hw), v: mul(v, hh), a, b, c, k: [0, 0, 0, 0] }; };

const T = [0, 1.7, .1], g = (x, k) => x.map(v => v*k);
export const BENCH_Z = 3.1; // the workshop view hangs the piece here, away from the wall, so you can walk behind it
export const WORKSHOP = { exposure: .62, wall: [.62, .63, .65], floor: [.3, .3, .31], ceil: [.75, .75, .75], gloss: .7,
  lights: () => [spot([1.6, 3.4, 5.6], [0, 1.7, 3.2], { I: 55, color: [1, .95, .88], cone: 34 }), glow([0, 3.68, 3.2], [0, -1, 0], 2.8, 1.6, [2.6, 2.7, 2.9], undefined, undefined, [0, 0, -1]), glow([-.6, 1.9, .02], [0, 0, 1], 1.5, 1.1, [2.4, 2.6, 3]), glow([1.2, 1.9, 6.98], [0, 0, -1], 1.6, 1.2, [2.2, 2.6, 3.4], [2.6, 2.5, 2.4], [3, 2.4, 1.7])] };
export const SCENES = {
  Nocturne: { note: 'One framed lamp in a dark room', exposure: 2.3, wall: [.55, .54, .53], floor: [.3, .29, .28], ceil: [.45, .45, .45], gloss: 1,
    lights: (w, h, o) => [spot([.9, 3.45, 3.3], T, { I: 170, gate: [w, h, o] }), glow([0, 1.9, 6.98], [0, 0, -1], 3.0, 1.3, [.015, .03, .08], [.05, .09, .19], [.16, .13, .12])] },
  Gallery: { note: 'White cube, soft ceiling, two lamps, one tall window', exposure: .6, wall: [.8, .79, .77], floor: [.36, .35, .34], ceil: [.8, .8, .8], gloss: .8,
    lights: (w, h, o) => [spot([-1.5, 3.5, 2.9], T, { I: 48, cone: 27 }), spot([1.5, 3.5, 2.9], T, { I: 48, cone: 27 }), glow([0, 3.68, 4.6], [0, -1, 0], 2.6, .7, [3.2, 3.25, 3.35], undefined, undefined, [0, 0, -1]), glow([-1.1, 1.75, 6.98], [0, 0, -1], .8, 1.35, [2.6, 3.7, 5.2], [3.6, 4.2, 4.8], [4.4, 4.1, 3.5])] },
  'Golden hour': { note: 'Low sun through a side window', exposure: .95, wall: [.74, .72, .69], floor: [.34, .27, .21], ceil: [.7, .68, .65], gloss: 1,
    lights: (w, h, o) => [{ ...spot([3.4, 2.3, 4.6], T, { I: 190, color: [1, .64, .33], r: .035, gate: [w, h, o], soft: .02 }), lamp: false }, glow([3.49, 1.9, 4.3], [-1, 0, 0], 1.5, 1.2, [1.7, 2.7, 4.6], [4.2, 3.3, 2.9], [6.5, 3.0, 1.1])] },
  Horizon: { note: 'A sunset sized glow facing the piece', exposure: 1.0, wall: [.5, .49, .5], floor: [.16, .155, .16], ceil: [.4, .4, .42], gloss: 1.2,
    lights: (w, h, o) => [glow([0, 1.75, 6.98], [0, 0, -1], 3.1, 1.5, [.06, .13, .62], [1.35, .32, .5], [2.6, 1.05, .16]), spot([-1.2, 3.5, 3.2], T, { I: 75, color: [1, .8, .58], gate: [w, h, o] })] },
  Chroma: { note: 'Two coloured lamps from opposite sides', exposure: 1.9, wall: [.6, .6, .6], floor: [.24, .24, .24], ceil: [.45, .45, .45], gloss: 1,
    lights: (w, h, o) => [spot([-2.7, 3.3, 3.0], T, { I: 95, color: [.1, .5, 1], gate: [w, h, o] }), spot([2.7, 3.3, 3.0], T, { I: 85, color: [1, .25, .13], gate: [w, h, o] }), glow([0, 1.9, 6.98], [0, 0, -1], 3.1, 1.3, [.05, .1, .42], [.22, .07, .34], [.6, .13, .12])] },
};

export function furnish(m, lights, { bench, figure, posts }) {
  if (posts) { bench = figure = false; for (const x of posts.xs) { m.box([x, posts.top/2, BENCH_Z-.012], [.012, posts.top/2, .012], 4); m.box([x, .012, BENCH_Z], [.025, .012, .3], 4); } }
  for (const l of lights) if (l.lamp) { const b = add(l.p, mul(l.n, -.012)), e = add(l.p, mul(l.n, -.17)); m.tube(e, b, .045, 4, 14); m.tube(add(l.p, mul(l.n, -.09)), [b[0], ROOM.max[1], b[2]], .008, 4, 5); }
  if (bench) { m.box([0, .42, 4.1], [.8, .035, .21], 5); for (const s of [-1, 1]) m.box([s*.62, .19, 4.1], [.025, .195, .17], 4); }
  if (figure) { // 1.72 m standing visitor, facing the art
    const [x, z] = [-1.15, 2.5];
    for (const s of [-1, 1]) {
      m.loft([[x+s*.1, 0, z-.05, .045, .13], [x+s*.1, .06, z-.03, .045, .11], [x+s*.095, .12, z, .048, .055], [x+s*.09, .45, z, .062, .068], [x+s*.085, .88, z, .09, .1]], 6, 12);
      m.loft([[x+s*.235, .74, z-.02, .028, .035], [x+s*.245, .84, z, .03, .034], [x+s*.235, 1.1, z+.01, .042, .046], [x+s*.19, 1.4, z, .055, .06], [x+s*.12, 1.45, z, .02, .03]], 6, 12);
    }
    m.loft([[x, .8, z, .15, .1], [x, .92, z, .18, .12], [x, 1.1, z, .165, .11], [x, 1.32, z, .2, .12], [x, 1.42, z, .15, .09], [x, 1.47, z, .06, .06], [x, 1.5, z, .05, .055]], 6, 20);
    m.loft([[x, 1.46, z, .05, .055], [x, 1.53, z-.01, .06, .075], [x, 1.6, z-.01, .076, .096], [x, 1.68, z, .068, .088], [x, 1.72, z+.005, .004, .006]], 7, 16);
  }
}
