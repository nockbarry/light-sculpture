// Freestanding and hanging kinetic sculptures for the museum. build(mesh, t): origin on the floor under the piece, y up, metres.
// Material slots as in sculptures.js: 1 mirror, 2 second mirror, 3/4 dark steel. Forms and motion only; no mechanisms designed.
import { V } from './mesh.js';
const { add, sub, mul, cross, norm } = V, { sin, cos, PI, sqrt, hypot, max, min, abs, acos, floor } = Math, TAU = 2*PI;
export const rnd = i => { const x = sin(i*127.1+11.7)*43758.5453; return x-floor(x); };
export const mix = (a, b, k) => a+(b-a)*k;
export const smooth = x => { x = min(1, max(0, x)); return x*x*(3-2*x); };
export const quad = (m, a, b, c, d, f, k) => { const n = norm(cross(sub(b, a), sub(d, a))); m.tri(a, b, c, n, n, n, f, k); m.tri(a, c, d, n, n, n, f, k); };
export function rod(m, a, b, r, mat, seg = 3) { // open tube, cheap enough for hundreds of wires
  const x = norm(sub(b, a)), u = norm(cross(x, abs(x[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(x, u), D = Array.from({ length: seg }, (_, i) => add(mul(u, cos(i/seg*TAU)), mul(v, sin(i/seg*TAU))));
  for (let i = 0; i < seg; i++) { const p = D[i], q = D[(i+1)%seg], A = add(a, mul(p, r)), B = add(a, mul(q, r)), C = add(b, mul(q, r)), E = add(b, mul(p, r)); m.tri(A, C, B, p, q, q, mat); m.tri(A, E, C, p, p, q, mat); }
}
export const turn = (p, axis, a) => { const c = cos(a), s = sin(a), d = axis[0]*p[0]+axis[1]*p[1]+axis[2]*p[2], k = cross(axis, p); return [0, 1, 2].map(i => p[i]*c+k[i]*s+axis[i]*d*(1-c)); };
let ball; function sphere() { if (ball) return ball; const P = [], n = 24, k = 14; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = i/n*TAU, b = j/k*PI; P.push([sin(b)*cos(a), cos(b), -sin(b)*sin(a)]); } const T = []; for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = j*(n+1)+i, b = a+1, c = a+n+1, d = c+1; if (j) T.push([a, d, b]); if (j < k-1) T.push([a, c, d]); } return ball = { P, T }; }
export const orb = (m, c, r, mat) => { const { P, T } = sphere(); for (const [a, b, d] of T) m.tri(add(c, mul(P[a], r)), add(c, mul(P[b], r)), add(c, mul(P[d], r)), P[a], P[b], P[d], mat); };

// Murmuration: wires fixed to the roof, folded mirrors riding up and down them as one flock
const WIRES = []; for (let i = 0, k = 0; k < 92; i++) { const a = i*2.39996, r = sqrt((i+.5)/92); WIRES.push([r*cos(a)*3.1, r*sin(a)*2.5, i]); k++; }
function murmuration(m, t) {
  const top = 7.9;
  for (const [x, z, id] of WIRES) {
    const u = x/3.1, v = z/2.5, r = hypot(u, v), mid = 4.75+.62*sin(u*2.4+t*.42)+.42*sin(v*3.1-t*.31+u), half = .22+.85*sqrt(max(0, 1-r*r))*(.62+.38*sin(t*.27+u*1.7-v)); let low = 9;
    for (let k = 0; k < 6; k++) {
      const f = (k+.5)/6*2-1, y = mid+half*f+.05*sin(t*.8+id*1.3+k); low = min(low, y);
      const yaw = 1.2*sin(u*1.6+y*.8+t*.33)+.9*sin(v*2-t*.22)+t*.12, tip = .5*sin(u*2.2-t*.5+k*.5), fold = .30+.16*sin(t*1.1+u*4+v*3), s = .135-.02*abs(f);
      const e = [cos(yaw), 0, -sin(yaw)], g = [sin(yaw)*cos(tip), sin(tip), cos(yaw)*cos(tip)], n = cross(g, e), c = [x, y, z], A = add(c, mul(g, s*.95)), B = add(c, mul(g, -s*.7));
      for (const d of [1, -1]) { const w = add(c, add(mul(e, d*s*cos(fold)*1.25), add(mul(n, s*sin(fold)*1.25), mul(g, -s*.35)))), q = norm(cross(sub(w, A), sub(B, A))); m.tri(A, w, B, q, q, q, d > 0 ? 1 : 2, d > 0 ? 2 : 1); }
    }
    rod(m, [x, top, z], [x, low-.03, z], .0016, 4);
  }
}
// Cyclone: a five metre tower of mirrored slabs, each turned a few degrees on from the one below
function cyclone(m, t) {
  const N = 66, y0 = .24, H = 4.8, wind = .062+.05*sin(t*.23), h = H/N; rod(m, [0, .02, 0], [0, y0+H+.1, 0], .03, 4, 8);
  for (let i = 0; i < N; i++) {
    const f = (i+.5)/N, y = y0+i*h, a = t*.22+(i-N/2)*wind+.3*sin(t*.5-f*5), L = .24+.52*(sin(f*PI)**.8)*(.74+.26*sin(f*7.2-t*.45)), w = .13+.10*sin(f*PI), e = [cos(a), 0, sin(a)], g = [-sin(a), 0, cos(a)], k = .010*(i%2 ? 1 : -1);
    const ring = (z, d) => [[1, 0], [.38, 1], [-.38, 1], [-1, 0], [-.38, -1], [.38, -1]].map(([p, q]) => [e[0]*p*(L+d)+g[0]*q*(w+d), z, e[2]*p*(L+d)+g[2]*q*(w+d)]), A = ring(y+.003, k), B = ring(y+h-.006, -k), c0 = [0, y+.003, 0], c1 = [0, y+h-.006, 0], up = [0, 1, 0], dn = [0, -1, 0];
    for (let j = 0; j < 6; j++) { const q = (j+1)%6; quad(m, A[q], A[j], B[j], B[q], j%3 === 1 ? 2 : 1, 0); m.tri(c1, B[q], B[j], up, up, up, 1); m.tri(c0, A[j], A[q], dn, dn, dn, 1); }
  }
}
// Gyre: seven mirrored rings, each hinged inside the last, around a chrome ball
function gyre(m, t) {
  const C = [0, 2.05, 0], K = 7, S = 54; rod(m, [0, .02, 0], [0, .42, 0], .03, 4, 8); let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  for (let k = 0; k < K; k++) {
    const r = 1.60-k*.185, w = .075-k*.004, ax = k%2 ? X : Y, a = t*(.16+.045*k)*(k%3 === 1 ? -1 : 1)+k*.7; [X, Y, Z] = [X, Y, Z].map(v => turn(v, ax, a));
    const at = (i, z, d = 0) => { const b = i/S*TAU; return add(C, add(add(mul(X, (r+d)*cos(b)), mul(Y, (r+d)*sin(b))), mul(Z, z))); };
    for (let i = 0; i < S; i++) { quad(m, at(i, w, .006), at(i, -w, .006), at(i+1, -w, .006), at(i+1, w, .006), k%2 ? 2 : 1, 0); quad(m, at(i, -w), at(i, w), at(i+1, w), at(i+1, -w), k%2 ? 1 : 2, 0); for (const s of [1, -1]) s > 0 ? quad(m, at(i, w), at(i, w, .006), at(i+1, w, .006), at(i+1, w), 4) : quad(m, at(i, -w, .006), at(i, -w), at(i+1, -w), at(i+1, -w, .006), 4); }
    if (k < K-1) { const q = k%2 ? Y : X; for (const s of [1, -1]) rod(m, add(C, mul(q, s*r)), add(C, mul(q, s*(r-.185))), .009, 4, 5); }
  }
  orb(m, C, .27, 1);
}
// Trefoil: one endless knotted spine carrying mirror slats, with a twist that never stops travelling round it
function trefoil(m, t) {
  const N = 210, C = [0, 2.15, 0], g = .1*t, K = i => { const a = i/N*TAU, s = .52, r = 2+cos(3*a); let p = [r*cos(2*a)*s, r*sin(2*a)*s, sin(3*a)*s*1.15]; p = turn(p, [0, 1, 0], g); return add(C, p); };
  const P = Array.from({ length: N+1 }, (_, i) => K(i)); rod(m, [0, .02, 0], [0, .62, 0], .03, 4, 8); const st = P.reduce((b, p) => p[1] < b[1] ? p : b); rod(m, [0, .6, 0], st, .016, 4, 8);
  for (let i = 0; i < N; i++) {
    const p = P[i], T = norm(sub(P[(i+1)%N], P[(i+N-1)%N])), o = norm(sub(p, C)), u = norm(cross(T, cross(o, T))), v = cross(T, u), a = i/N*TAU*2.5+t*.55+.5*sin(i/N*TAU*3-t*.4), w = .25+.06*sin(i/N*TAU*3+t*.6), L = .46*hypot(...sub(P[(i+1)%N], P[i]));
    const e = add(mul(u, cos(a)), mul(v, sin(a))), A = add(p, mul(e, w)), B = add(p, mul(e, -w)), d = mul(T, L); quad(m, sub(A, d), add(A, d), add(B, d), sub(B, d), 1, 2); rod(m, P[i], P[i+1], .014, 4, 4);
  }
}
// Dahlia: 233 folded petals on a ball that breathes between a closed chrome bud and an open star
const SEEDS = Array.from({ length: 233 }, (_, i) => { const y = 1-(i+.5)/233*2, r = sqrt(1-y*y), a = i*2.39996; return [r*cos(a), y, r*sin(a)]; });
function dahlia(m, t) {
  const C = [0, 2.0, 0], R = .40; rod(m, [0, .02, 0], C, .02, 4, 8); orb(m, C, R*.93, 1);
  SEEDS.forEach((s, i) => {
    const d = turn(s, [0, 1, 0], t*.09), n = d, up = norm([.25, 1, .1]), g0 = norm(sub(up, mul(n, up[0]*n[0]+up[1]*n[1]+up[2]*n[2]))), open = smooth(.5+.75*sin(t*.38-acos(s[1])*1.5)), a = mix(.16, 1.32, open), g = add(mul(g0, cos(a)), mul(n, sin(a))), b = add(mul(n, cos(a)), mul(g0, -sin(a))), e = cross(g, b);
    const o = add(C, mul(n, R)), L = mix(.24, .50, open), w = .088, f = .028, A = o, Z = add(o, mul(g, L)), l = add(add(o, mul(g, L*.55)), add(mul(e, w), mul(b, f))), r = add(add(o, mul(g, L*.55)), add(mul(e, -w), mul(b, f)));
    const p = norm(cross(sub(Z, A), sub(l, A))), q = norm(cross(sub(r, A), sub(Z, A))), k = p[0]*b[0]+p[1]*b[1]+p[2]*b[2] > 0; m.tri(A, Z, l, p, p, p, k ? 5 : 1, k ? 1 : 5); m.tri(A, r, Z, q, q, q, k ? 5 : 1, k ? 1 : 5);
  });
}
export const FREE = [
  { id: 'murmuration', name: 'Murmuration', build: murmuration, accent: 'Dichroic', blurb: 'Over five hundred folded mirrors, plain silver on one side and colour-shifting on the other, ride up and down ninety-two wires, turning together like starlings at dusk. When the sun comes through the roof, the whole hall fills with moving light.' },
  { id: 'cyclone', name: 'Cyclone', build: cyclone, accent: 'Gold', blurb: 'Sixty-six mirrored slabs stacked five metres high. Each turns a few degrees on from its neighbour, so the twist winds up, loosens and winds again.' },
  { id: 'gyre', name: 'Gyre', build: gyre, accent: 'Gold', blurb: 'Seven mirrored rings, each hinged inside the last. Every ring turns at its own speed, so the pattern never settles.' },
  { id: 'trefoil', name: 'Trefoil', build: trefoil, accent: 'Copper', blurb: 'A single knotted spine with no beginning or end. Two hundred and ten mirror slats twist around it, silver on one side and copper on the other.' },
  { id: 'dahlia', name: 'Dahlia', build: dahlia, finish: 'Gold', blurb: 'A ball of 233 folded petals that opens in a slow wave from top to bottom. The petals are gold mirror outside and red lacquer inside, so it blushes as it opens.' },
];
