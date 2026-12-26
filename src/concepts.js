// Early concepts: form and motion are real, parts are not designed yet. Same conventions as sculptures.js.
import { V } from './mesh.js';
const { add, sub, mul, cross, norm } = V, { sin, cos, tan, PI, sqrt, hypot, atan2, max, min, floor, round } = Math, D = PI/180;
const P = (key, label, min, max, step, value) => ({ key, label, min, max, step, value });
const rnd = i => { const x = sin(i*127.1+11.7)*43758.5453; return x-floor(x); };
const polar = (r, a, z) => [r*cos(a), r*sin(a), z];
const plate = (m, r, z, mat = 3) => m.tube([0, 0, .001], [0, 0, z], r, mat, 72);

// ---- Apparition: mirrors whose thrown light assembles into a picture
function moonPoints(n) { // evenly spread points inside a crescent and three small stars, in a unit square
  const inside = (x, y) => (hypot(x, y) < .92 && hypot(x-.42, y-.16) > .74) || [[.42, .30, .15], [.66, -.18, .10], [.20, -.22, .08]].some(([a, b, r]) => { const d = hypot(x-a, y-b), th = atan2(y-b, x-a); return d < r*(.55+.45*cos(4*th)); });
  let lo = .02, hi = .3, best = []; for (let k = 0; k < 24; k++) { const s = (lo+hi)/2, q = []; for (let j = -60; j <= 60; j++) for (let i = -60; i <= 60; i++) { const x = (i+(j&1)/2)*s, y = j*s*.866; if (Math.abs(x) < 1 && Math.abs(y) < 1 && inside(x, y)) q.push([x, y]); } if (q.length >= n) { lo = s; best = q; } else hi = s; }
  return best.slice(0, n);
}
const memo = {};
const pairUp = (tiles, pts) => { // keep neighbours together so the wedge angles stay small
  const cols = 14, sort = a => { const o = a.map((p, i) => ({ p, i })).sort((u, v) => u.p[0]-v.p[0]), out = []; for (let c = 0; c < cols; c++) out.push(...o.slice(round(c*a.length/cols), round((c+1)*a.length/cols)).sort((u, v) => u.p[1]-v.p[1])); return out; };
  const A = sort(tiles), B = sort(pts), r = []; A.forEach((a, k) => r[a.i] = B[k].p); return r;
};
export const CONCEPTS = [
  { id: 'apparition', name: 'Apparition', tag: '1 motor', blurb: 'On the wall it looks like a scatter of small mirrors. Every one sits on its own wedge, so once per turn all their light lands together and draws a moon across the room. Then it breaks into sparks again. Idea for the drive: one sliding plate behind the mirrors, with each mirror hooked to it in a different direction.',
    params: [P('r', 'Radius (m)', .35, .9, .01, .62), P('size', 'Mirror (mm)', 30, 80, 1, 44), P('span', 'Picture size (m)', .5, 1.4, .01, 1.05), P('scatter', 'Scatter (°)', 0, 14, .1, 6)], size: p => ({ w: p.r, h: p.r, round: true }),
    build(m, p, t, ctx) {
      const s = p.size/1000+.005, key = [p.r, p.size].join(); if (memo.k !== key) { const T = []; for (let j = -40; j <= 40; j++) for (let i = -40; i <= 40; i++) { const x = (i+(j&1)/2)*s, y = j*s*.866, d = hypot(x, y)/p.r; if (d < 1 && (d < .62 || rnd(i*37+j*91+5) > (d-.62)*1.9)) T.push([x, y]); } memo.k = key; memo.T = T; memo.Q = pairUp(T.map(q => [-q[0], q[1]]), moonPoints(T.length)); }
      const L = ctx.light, amp = p.scatter*D*sin(t*.2);
      plate(m, p.r+.02, .006);
      memo.T.forEach(([x, y], i) => {
        const q = memo.Q[i], c = [x, y, .022], T = [-3.5, .05+q[1]*p.span, 2.75+q[0]*p.span]; let n = norm(add(norm(sub(L, c)), norm(sub(T, c)))); const a = rnd(i+3)*2*PI; n = norm(add(n, [amp*cos(a), amp*sin(a), 0]));
        const u = norm(cross([0, 1, 0], n)), v = cross(n, u), r = p.size/2000, f = k => add(c, add(mul(u, r*cos(k*PI/3)/.866), mul(v, r*sin(k*PI/3)/.866))); m.flat([0, 1, 2, 3, 4, 5].map(k => f(k+.5)), 1, 0); m.tube([x, y, .006], add(c, mul(n, -.002)), .006, 4, 6);
      });
    } },
  { id: 'syzygy', name: 'Syzygy', tag: '1 motor', blurb: 'A round mirror cut into rings, all tilted a degree or two. When they line up it is one perfect mirror. Then each ring turns at its own slow speed and your reflection shears into ripples, until they all line up again. Idea for the drive: one shaft lying flat along a radius, with a small pinion under each ring.',
    params: [P('r', 'Radius (m)', .4, .95, .01, .68), P('n', 'Rings', 4, 18, 1, 10), P('tilt', 'Tilt (°)', .3, 4, .1, 2.2), P('gap', 'Gap (mm)', 1, 10, .5, 3), P('drift', 'Speed step', .02, .6, .01, .34)], size: p => ({ w: p.r, h: p.r, round: true }),
    build(m, p, t) {
      const w = p.r/(p.n+.35), z0 = .014+p.r*tan(p.tilt*D); plate(m, p.r*.97, .008);
      for (let k = 0; k < p.n; k++) { const r0 = w*(k+.35)+(k ? p.gap/2000 : 0)-(k ? 0 : w*.35), r1 = w*(k+1.35)-p.gap/2000, a = t*.22*(1+k*p.drift)+1.1, tz = tan(p.tilt*D), n = norm([-tz*cos(a), -tz*sin(a), 1]), S = 84;
        const at = (r, b) => { const q = polar(r, b, 0); return [q[0], q[1], z0+tz*(q[0]*cos(a)+q[1]*sin(a))]; };
        for (let i = 0; i < S; i++) { const b = i/S*2*PI, c = (i+1)/S*2*PI, A = at(max(1e-5, r0), b), B = at(r1, b), C = at(r1, c), E = at(max(1e-5, r0), c); m.tri(A, B, C, n, n, n, 1, 0); m.tri(A, C, E, n, n, n, 1, 0); } }
    } },
  { id: 'mercury', name: 'Mercury', tag: 'Air, 3 lines', blurb: 'A pool of flat mirrors that swell into chrome droplets and sink back flat, as if the wall were breathing. Each one is stretched mirror film over a shallow cup. Idea for the drive: no gears at all, just three small air pumps that fill the cups in turn, so the swelling travels.',
    params: [P('n', 'Droplets', 20, 220, 1, 150), P('w', 'Width (m)', .8, 2.4, .05, 1.7), P('swell', 'Swell', 0, .2, .005, .15), P('flow', 'Waves', .3, 3, .05, 1.1)], size: p => ({ w: p.w/2, h: p.w*.32 }),
    build(m, p, t, ctx) {
      const key = [p.n, p.w].join(); if (memo.m !== key) { // drops settle largest first inside a flowing outline
        const W = p.w/2, F = (x, y) => { const u = x/W; const c = .16*W*sin(u*2.6+.5), h = W*(.50-.20*u+.10*sin(u*5+1))*sqrt(max(0, 1-u*u)); return h-Math.abs(y-c); }, C = []; let seed = 1, lim = W*.17;
        while (C.length < p.n && lim > .008) { let ok = false; for (let k = 0; k < 260 && !ok; k++) { const x = (rnd(seed++)*2-1)*W, y = (rnd(seed++)*2-1)*W*.8; let r = F(x, y)*.8; for (const q of C) r = min(r, hypot(q[0]-x, q[1]-y)-q[2]-.006); if (r >= lim) { C.push([x, y, min(r, lim*1.12)]); ok = true; } } if (!ok) lim *= .93; }
        memo.m = key; memo.C = C; }
      for (const [x, y, r] of memo.C) { const line = ((floor((x/p.w+.5)*p.flow*3+y*1.4)%3)+3)%3, f = .5-.5*cos(t*.7-line*2*PI/3), h = r*p.swell*f+1e-4, fast = ctx.view?.fast, S = fast ? (r > .05 ? 24 : 12) : r > .05 ? 30 : 20, K = fast ? (r > .05 ? 3 : 2) : r > .05 ? 6 : 4;
        m.tube([x, y, .001], [x, y, .011], r+.0015, 4, S); const V = []; // shared vertices, so each point is worked out once
        for (let k = 0; k <= K; k++) for (let i = 0; i <= S; i++) { const u = k/K, b = i/S*2*PI, c = cos(b), s = sin(b), g = 2*h*u/r, l = 1/hypot(g, 1); V.push([[x+u*r*c, y+u*r*s, .0115+h*(1-u*u)], [g*c*l, g*s*l, l]]); }
        for (let k = 0; k < K; k++) for (let i = 0; i < S; i++) { const w = S+1, A = V[k*w+i], B = V[(k+1)*w+i], C = V[(k+1)*w+i+1], E = V[k*w+i+1]; m.tri(A[0], B[0], C[0], A[1], B[1], C[1], 1, 0); if (k) m.tri(A[0], C[0], E[0], A[1], C[1], E[1], 1, 0); } }
    } },
  { id: 'bloom', name: 'Bloom', tag: '1 motor', blurb: 'A mirror disc behind two thin black screens of spiral lines. Where the lines cross, huge soft petals appear, and turning a screen by a hair sweeps the petals right across the disc. Idea for the drive: two ring gears and one pinion between them, turning the screens opposite ways.',
    params: [P('r', 'Radius (m)', .4, .95, .01, .7), P('n', 'Lines', 30, 140, 1, 84), P('petals', 'Petals', 1, 12, 1, 5), P('curl', 'Curl', -4, 4, .1, 2.2), P('beat', 'Petal curl', -3, 3, .1, .9), P('duty', 'Line width', .2, .7, .01, .52)], size: p => ({ w: p.r, h: p.r, round: true }),
    build(m, p, t) {
      plate(m, p.r, .008); const S = 40; for (let i = 0; i < 72; i++) m.flat([[0, 0, .0085], polar(p.r, i/72*2*PI, .0085), polar(p.r, (i+1)/72*2*PI, .0085)], 1, 0);
      for (const [n, curl, z, dir] of [[p.n, p.curl, .013, 1], [p.n+p.petals, (p.n*p.curl+2*PI*p.beat)/(p.n+p.petals), .017, -1]]) { const g = 2*PI/n*p.duty, r0 = .09*p.r;
        for (let i = 0; i < n; i++) for (let k = 0; k < S; k++) { const a = i/n*2*PI+dir*t*.004, f = (j, e) => { const r = r0+(p.r-r0)*j/S; return polar(r, a+curl*(r/p.r)+e*g, z); }; m.flat([f(k, 0), f(k+1, 0), f(k+1, 1), f(k, 1)], 4); }
        for (let i = 0; i < 72; i++) m.flat([polar(r0*.2, i/72*2*PI, z), polar(r0*1.05, i/72*2*PI, z), polar(r0*1.05, (i+1)/72*2*PI, z), polar(r0*.2, (i+1)/72*2*PI, z)], 4);
        for (let i = 0; i < 96; i++) m.flat([polar(p.r-.004, i/96*2*PI, z), polar(p.r+.006, i/96*2*PI, z), polar(p.r+.006, (i+1)/96*2*PI, z), polar(p.r-.004, (i+1)/96*2*PI, z)], 4); }
    } },
];
