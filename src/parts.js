// Printable / laser-cut part modeller. Parts are triangle arrays in millimetres, 18 floats per triangle (3 positions, 3 normals).
// The same functions draw the parts in the scene (coarse) and export STL files (fine).
const { PI, cos, sin, hypot, atan2, acos, sqrt, max, min, abs, round } = Math;
export const circle = (r, n, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx+r*cos(i/n*2*PI), cy+r*sin(i/n*2*PI)]);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const arc = (r, a, b, n, cx = 0) => Array.from({ length: n+1 }, (_, i) => { const t = a+(b-a)*i/n; return [cx+r*cos(t), r*sin(t)]; });
export const link = (R, r, L, n) => { const a = acos((R-r)/L); return [...arc(R, a, 2*PI-a, max(6, round(n*.75))), ...arc(r, -a, a, max(3, round(n*.4)), L)]; }; // belt around two circles
export const sector = (r0, r1, a, b, n = 5) => [...arc(r1, a, b, n), ...arc(r0, b, a, n)];
const area = p => p.reduce((s, a, i) => { const b = p[(i+1)%p.length]; return s+a[0]*b[1]-b[0]*a[1]; }, 0)/2;
const cr = (a, b, c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);

export function triangulate(outer, holes = []) { // ear clipping, holes bridged into the outline
  let P = area(outer) > 0 ? outer.slice() : outer.slice().reverse();
  const H = holes.map(h => area(h) < 0 ? h.slice() : h.slice().reverse()).sort((a, b) => max(...b.map(p => p[0]))-max(...a.map(p => p[0])));
  for (const h of H) {
    let k = 0; h.forEach((p, i) => { if (p[0] > h[k][0]) k = i; }); const M = h[k]; let best = 1e9, bi = -1, I;
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i+1)%P.length]; if (a[1] > M[1] || b[1] < M[1] || a[1] === b[1]) continue;
      const x = a[0]+(M[1]-a[1])/(b[1]-a[1])*(b[0]-a[0]); if (x >= M[0]-1e-9 && x-M[0] < best) { best = x-M[0]; I = [x, M[1]]; bi = a[0] > b[0] ? i : (i+1)%P.length; } }
    if (bi < 0) throw Error('hole outside outline'); const V = P[bi], s = V[1] < M[1] ? [M, V, I] : [M, I, V]; let bt = 1e9, pick = bi;
    for (let i = 0; i < P.length; i++) { const p = P[i], a = P[(i+P.length-1)%P.length], b = P[(i+1)%P.length]; if (cr(a, p, b) >= 0 || (p[0] === V[0] && p[1] === V[1])) continue;
      if (cr(s[0], s[1], p) >= 0 && cr(s[1], s[2], p) >= 0 && cr(s[2], s[0], p) >= 0) { const t = abs(atan2(p[1]-M[1], p[0]-M[0])); if (t < bt) { bt = t; pick = i; } } }
    // bridges duplicate vertices: use the copy that actually faces the hole
    const see = i => { const a = P[(i+P.length-1)%P.length], p = P[i], b = P[(i+1)%P.length], l = cr(a, p, M) >= 0, r = cr(p, b, M) >= 0; return cr(a, p, b) >= 0 ? l && r : l || r; }, W = P[pick];
    for (let i = 0; i < P.length; i++) if (P[i][0] === W[0] && P[i][1] === W[1] && see(i)) { pick = i; break; }
    P = [...P.slice(0, pick+1), ...h.slice(k), ...h.slice(0, k+1), ...P.slice(pick)];
  }
  const T = [], ix = P.map((_, i) => i); let guard = 0;
  while (ix.length > 3 && guard < ix.length+2) {
    let cut = false;
    for (let i = 0; i < ix.length; i++) {
      const a = P[ix[(i+ix.length-1)%ix.length]], b = P[ix[i]], c = P[ix[(i+1)%ix.length]]; if (cr(a, b, c) <= 1e-10) continue; let ok = true;
      for (const j of ix) { const p = P[j]; if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1]) || (p[0] === c[0] && p[1] === c[1])) continue; if (cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0) { ok = false; break; } }
      if (ok) { T.push([a, b, c]); ix.splice(i, 1); cut = true; break; }
    }
    if (!cut) { guard++; ix.push(ix.shift()); if (guard > ix.length) throw Error('triangulation failed'); } else guard = 0;
  }
  T.push([P[ix[0]], P[ix[1]], P[ix[2]]]); return T;
}
const put = (o, a, b, c, na, nb = na, nc = na) => o.push(...a, ...b, ...c, ...na, ...nb, ...nc);
export function extrude(outer, holes, z0, z1) {
  const o = [];
  for (const [a, b, c] of triangulate(outer, holes)) { put(o, [...a, z1], [...b, z1], [...c, z1], [0, 0, 1]); put(o, [...a, z0], [...c, z0], [...b, z0], [0, 0, -1]); }
  for (const [loop, out] of [[outer, 1], ...(holes || []).map(h => [h, -1])]) {
    const p = (area(loop) > 0) === (out > 0) ? loop : loop.slice().reverse(), n = p.length, en = p.map((a, i) => { const b = p[(i+1)%n], l = hypot(b[0]-a[0], b[1]-a[1]) || 1; return [(b[1]-a[1])/l, -(b[0]-a[0])/l]; });
    const vn = (i, e) => { const a = en[(i+n-1)%n], b = en[i]; if (a[0]*b[0]+a[1]*b[1] < .65) return [...en[e], 0]; const x = a[0]+b[0], y = a[1]+b[1], l = hypot(x, y); return [x/l, y/l, 0]; };
    for (let i = 0; i < n; i++) { const j = (i+1)%n, a = p[i], b = p[j], na = vn(i, i), nb = vn(j, i); put(o, [...a, z0], [...b, z0], [...b, z1], na, nb, nb); put(o, [...a, z0], [...b, z1], [...a, z1], na, nb, na); }
  }
  return o;
}
export function revolve(prof, seg) { // closed counter-clockwise profile of [radius, z]
  const o = [], n = prof.length;
  for (let i = 0; i < n; i++) { const a = prof[i], b = prof[(i+1)%n]; if (a[0] < 1e-9 && b[0] < 1e-9) continue; const l = hypot(b[0]-a[0], b[1]-a[1]), nr = (b[1]-a[1])/l, nz = -(b[0]-a[0])/l;
    for (let k = 0; k < seg; k++) { const t = k/seg*2*PI, u = ((k+1)%seg)/seg*2*PI, p = (q, w) => [q[0]*cos(w), q[0]*sin(w), q[1]], m = w => [nr*cos(w), nr*sin(w), nz];
      if (a[0] > 1e-9) put(o, p(a, t), p(a, u), p(b, u), m(t), m(u), m(u)); if (b[0] > 1e-9) put(o, p(a, t), p(b, u), p(b, t), m(t), m(u), m(t)); } }
  return o;
}
export const map = (t, f, off = [0, 0, 0]) => { const o = []; for (let i = 0; i < t.length; i += 3) { const v = f(t[i], t[i+1], t[i+2]); if (i%18 < 9) o.push(v[0]+off[0], v[1]+off[1], v[2]+off[2]); else o.push(...v); } return o; };
const upY = t => map(t, (x, y, z) => [x, z, -y]);      // profile drawn in (x, -z), extruded upward in y
const alongX = t => map(t, (a, b, h) => [-h, b, a]);   // profile drawn in (z, y), extruded along x
const S = (...a) => a.flat();

// ---------- the parts ----------
// Self-keying eccentric. Slides on an 8 mm rod; dog teeth lock it to its neighbour turned by `step`, so one part repeated makes a travelling wave.
export const HUB = 7.5, journal = e => e+4.1+3.4;
export function cam({ e, step, pitch, q = 1 }) {
  const n = round(16*q), B = 4.15, a = step*PI/180, g = .035, T = 9, d = PI/180, D = 4;
  const teeth = (rot, from, to, z0, z1) => [0, PI].flatMap(k => extrude(sector(B, HUB, rot+k+from, rot+k+to, max(2, round(3*q))), [], z0, z1));
  return S(extrude(circle(journal(e), n+4, e, 0), [circle(B, max(8, n/2|0))], 0, T), extrude(circle(HUB, n), [circle(B, max(8, n/2|0))], T-.2, pitch-D), teeth(0, 0, 60*d, -D+.4, .2), teeth(a, 60*d+g, PI-g, pitch-D-.2, pitch-.3));
}
// Flat drive: gear with a ring of 7 pin holes, so one part serves every position in the wave
export function flatGear({ teeth, e, t, q = 1 }) {
  const n = teeth, p = [], w = PI/n, r = n/2; // module 1
  for (let i = 0; i < n; i++) { const c = i*2*w; for (const [R, a] of [[r-1.2, -.80], [r-.1, -.48], [r+.95, -.24], [r+.95, .24], [r-.1, .48], [r-1.2, .80]]) p.push([R*cos(c+a*w), R*sin(c+a*w)]); }
  return extrude(p, [circle(1.6, max(8, round(12*q))), ...Array.from({ length: 7 }, (_, i) => circle(1.25, max(5, round(6*q)), e*cos(i*2*PI/7), e*sin(i*2*PI/7)))], 0, t);
}
// Pad glued to the mirror, collar on a 3 mm spindle, and the fork that straddles the ball
export function forkHub({ e, off, q = 1 }) {
  const n = round(12*q), H = e+4, k = hypot(10, e)+2.2; // tines just clear the gear face at full swing
  return S(upY(extrude(circle(3.4, n), [circle(1.55, max(6, round(8*q)))], -26, 26)), upY(extrude(rect(-13, -off+1.05, 13, -off+2.2), [], -26, 26)),
    upY(extrude([[-4.6, 1.8], [4.6, 1.8], [4.6, k], [2.55, k], [2.55, 4], [-2.55, 4], [-2.55, k], [-4.6, k]], [], -H, H)));
}
// Holds one end of a spindle. Screws to the board from behind.
export const post = ({ zs, deck, q = 1 }) => upY(extrude([...Array.from({ length: 9 }, (_, i) => { const a = -PI+PI*i/8; return [3.4*cos(a), -zs+3.4*sin(a)]; }), [3.4, -deck-5], [6, -deck], [-6, -deck], [-3.4, -deck-5]], [circle(1.55, max(6, round(8*q)), 0, -zs)], -3, 3));
export const wormScrew = ({ q = 1 }) => { const o = [], k = max(6, round(9*q)), pr = [[1.5, -8]]; for (let i = 0; i < 5; i++) { const z = -8+PI*i; pr.push([3.8, z+.0], [5.9, z+.95], [5.9, z+1.6], [3.8, z+2.5]); } pr.push([3.8, 8], [1.5, 8]); return revolve(pr, k*2); };
// Slat hub on a 20 mm mast tube, and its one-piece push rod (planar linkage)
export function slatHub({ r, face, q = 1, padW = 130 }) {
  const n = round(18*q);
  return S(upY(extrude(circle(16.5, n), [circle(10.2, n)], -7, 57)), upY(extrude(arm(r, n), [circle(10.6, n), circle(2.1, 8, r, 0)], -7, -1)),
    upY(extrude(rect(-9, -face+2, 9, -15.2), [], 4, 50)), upY(extrude(rect(-padW/2, -face, padW/2, -face+3), [], 6, 48)));
}
const arm = (r, n) => link(16, 6, r, n);
export const flatRod = ({ e, L, q = 1 }) => { const R = journal(e), n = round(20*q); return extrude(link(R+4.5, 6, L, n), [circle(R+.25, n), circle(2.15, 8, L, 0)], -3.5, 3.5); };
// Joystick-plate parts: ball on an M4 stem, snap socket, mirror cup
const arcProf = (R, z0, z1, n) => Array.from({ length: n+1 }, (_, i) => { const z = z0+(z1-z0)*i/n; return [sqrt(max(0, R*R-z*z)), z]; });
export const ball = ({ R = 7, q = 1 }) => { const b = 2.05, h = sqrt(R*R-b*b)-.02; return revolve([[b, -h], ...arcProf(R, -h, h, round(6*q)), [b, h]].filter((p, i, a) => !i || hypot(p[0]-a[i-1][0], p[1]-a[i-1][1]) > 1e-3), round(10*q)); };
export const socket = ({ q = 1 }) => { const R = 7.12; return revolve([[14, -5], [14, -3], [10, -3], [10, 4], ...arcProf(R, -5, 4, round(5*q)).reverse()], round(12*q)); };
export const cup = ({ R = 14, q = 1 }) => revolve([[2.05, 0], [6, 0], [6, 6], [R, 9], [R, 11], [4.05, 11], [4.05, 7.5], [2.05, 7.5]], round(12*q));
export const crank = ({ r, q = 1 }) => extrude(link(11, 6, r, round(14*q)), [circle(3.05, max(8, round(10*q))), circle(2.6, 8, r, 0)], 0, 8);
export const coupler = ({ L, q = 1 }) => extrude(link(7, 7.0001, L, round(14*q)), [circle(2.6, 8), circle(2.6, 8, L, 0)], 0, 6);
export const plate = (outline, holes, t) => extrude(outline.map(p => [p[0]*1000, p[1]*1000]), holes.map(h => circle(h.r*1000, h.n || 7, h.x*1000, h.y*1000)), 0, t);
// bought parts, for looks: NEMA 17 (42.3 mm square, 48 long) with a planetary gearbox, shaft along +z, front face at z=0
export const nema = () => ({ body: extrude([[-21, -16], [-16, -21], [16, -21], [21, -16], [21, 16], [16, 21], [-16, 21], [-21, 16]], [], -88, -46), gear: revolve([[0, -46], [18, -46], [18, 0], [11, 0], [11, 2], [0, 2]], 16), shaft: revolve([[0, 1], [4, 1], [4, 20], [0, 20]], 8) });

// 12 V worm gearmotor (JGY-370 pattern): lies flat, output shaft along +z, self-locking. Gearbox back at z=0.
export const worm = () => ({ body: extrude(rect(-10, -20, 22, 26), [], 0, 25), gear: map(revolve([[0, 0], [12.2, 0], [12.2, 32], [0, 32]], 14), (x, y, z) => [x, -z, y], [10, -19, 12.5]), shaft: revolve([[0, 24.8], [3, 24.8], [3, 38], [0, 38]], 8) });
const cache = new Map();
export function part(fn, o) { const k = fn.name+JSON.stringify(o); if (!cache.has(k)) { if (cache.size > 300) cache.clear(); cache.set(k, Float32Array.from(fn(o))); } return cache.get(k); }
export function stl(t) { // binary STL
  const n = t.length/18, b = new DataView(new ArrayBuffer(84+n*50)); b.setUint32(80, n, true); let o = 84;
  for (let i = 0; i < n; i++) { const p = k => t[i*18+k], u = [p(3)-p(0), p(4)-p(1), p(5)-p(2)], v = [p(6)-p(0), p(7)-p(1), p(8)-p(2)], c = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]], l = hypot(...c) || 1;
    for (const x of [...c.map(x => x/l), ...Array.from({ length: 9 }, (_, k) => p(k))]) { b.setFloat32(o, x, true); o += 4; } o += 2; }
  return b.buffer;
}
export function closed(t) { // every edge must be matched by its opposite: watertight shells
  const E = new Map(), k = i => `${round(t[i]*1e3)},${round(t[i+1]*1e3)},${round(t[i+2]*1e3)}`; let vol = 0;
  for (let i = 0; i < t.length; i += 18) { const v = [k(i), k(i+3), k(i+6)]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; for (let j = 0; j < 3; j++) { const e = v[j]+'|'+v[(j+1)%3]; E.set(e, (E.get(e) || 0)+1); }
    const [a, b, c, d, e, f, g, h, l] = t.slice(i, i+9); vol += (a*(e*l-f*h)-b*(d*l-f*g)+c*(d*h-e*g))/6; }
  let open = 0; for (const [e, n] of E) { const [a, b] = e.split('|'); if ((E.get(b+'|'+a) || 0) !== n) open++; } return { open, cm3: vol/1000 };
}
