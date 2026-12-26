// Large kinetic pieces for the south wing: swarms, clockwork and turning frames. Same conventions as sculptures3d.js; forms and motion only.
import { V } from './mesh.js'; import { quad, rod, turn, orb, rnd, mix, smooth } from './sculptures3d.js';
const { add, sub, mul, cross, norm } = V, { sin, cos, PI, sqrt, hypot, max, min, abs, floor } = Math, TAU = 2*PI, GA = 2.399963;
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], lin = (c, ...q) => { const o = [...c]; for (let i = 0; i < q.length; i += 2) for (let k = 0; k < 3; k++) o[k] += q[i][k]*q[i+1]; return o; };
const both = (m, a, b, c, d, f, k) => quad(m, a, b, c, d, f, k); // one sheet, a finish on each side
const hex = (m, c, x, y, r, f, b) => { const n = norm(cross(x, y)), P = []; for (let i = 0; i < 6; i++) P.push(lin(c, x, r*cos(i*PI/3), y, r*sin(i*PI/3))); for (let i = 1; i < 5; i++) m.tri(P[0], P[i], P[i+1], n, n, n, f, b); };
const seeds = n => Array.from({ length: n }, (_, i) => { const y = 1-(i+.5)/n*2, r = sqrt(1-y*y), a = i*GA; return [r*cos(a), y, r*sin(a)]; });

// ---------- Horologium: a floating clock movement the size of a house. Every pair of gears that touches is in mesh. ----------
const TH = .13; // tooth height
function gear(m, C, X, Y, r0, r1, N, w, ph, f, b, h = TH) { // flat toothed ring in the plane X, Y
  const Z = norm(cross(X, Y)), s = TAU/N, p = (r, a, z) => lin(C, X, r*cos(a), Y, r*sin(a), Z, z), z = w/2, r2 = r1+h;
  for (let i = 0; i < N; i++) { const a = [0, .42, .54, .88, 1].map(k => ph+(i+k)*s), R = [r1, r1, r2, r2, r1];
    quad(m, p(r0, a[0], z), p(r1, a[0], z), p(r1, a[4], z), p(r0, a[4], z), f); quad(m, p(r1, a[1], z), p(r2, a[2], z), p(r2, a[3], z), p(r1, a[4], z), f);
    quad(m, p(r1, a[0], -z), p(r0, a[0], -z), p(r0, a[4], -z), p(r1, a[4], -z), b); quad(m, p(r2, a[2], -z), p(r1, a[1], -z), p(r1, a[4], -z), p(r2, a[3], -z), b);
    for (let k = 0; k < 4; k++) quad(m, p(R[k], a[k], -z), p(R[k+1], a[k+1], -z), p(R[k+1], a[k+1], z), p(R[k], a[k], z), b); quad(m, p(r0, a[4], -z), p(r0, a[0], -z), p(r0, a[0], z), p(r0, a[4], z), f); }
}
function spokes(m, C, X, Y, r0, r1, n, w, ph, f, b) { const Z = norm(cross(X, Y)); for (let i = 0; i < n; i++) { const a = ph+i/n*TAU, d = lin([0, 0, 0], X, cos(a), Y, sin(a)), e = cross(Z, d), A = lin(C, d, r0), B = lin(C, d, r1); both(m, lin(A, e, -w, Z, .02), lin(B, e, -w*.45, Z, .02), lin(B, e, w*.45, Z, -.02), lin(A, e, w, Z, -.02), f, b); } }
function spire(m, c, up, down, r, a, f, g, n = 6) { // faceted needle, pointed at both ends
  const P = Array.from({ length: n }, (_, i) => lin(c, [cos(a+i/n*TAU), 0, sin(a+i/n*TAU)], r)), T = add(c, [0, up, 0]), B = add(c, [0, -down, 0]); for (let i = 0; i < n; i++) { const p = P[i], q = P[(i+1)%n]; for (const [x, y, z] of [[p, T, q], [q, B, p]]) { const k = norm(cross(sub(y, x), sub(z, x))); m.tri(x, y, z, k, k, k, i%2 ? f : g); } } }
const mated = (th, phB, NB, n) => { const f = (th-phB)/(TAU/NB); return th+PI-(TAU/n)*(.92-f); }; // turns a small gear so its teeth fall in the big one's gaps
function horologium(m, t) {
  const C = [0, 4.5, 0], X = [1, 0, 0], Y = [0, 0, -1], at = (x, y, z) => add(C, [x, y, z]), polar = (r, a) => [r*cos(a), 0, -r*sin(a)];
  spire(m, C, 3.35, 3.35, .30, t*.12, 1, 2, 8);
  const tier = (y, r1, N, wide, dir, sat, n, up, down) => { // one big wheel, with small wheels driven round its rim, each carrying a tower
    const ph = t*dir, R = (r1+TH/2), mod = R/N, rs = mod*n-TH/2, D = R+mod*n+.012; gear(m, at(0, y, 0), X, Y, r1-wide, r1, N, .055, ph, 1, 2); spokes(m, at(0, y, 0), X, Y, .16, r1-wide+.01, 6, .085, ph, 2, 1);
    for (let i = 0; i < sat; i++) { const th = i/sat*TAU+y, q = add(at(0, y, 0), polar(D, th)), p = mated(th, ph, N, n); gear(m, q, X, Y, rs*.60, rs, n, .05, p, 2, 1); spokes(m, q, X, Y, .02, rs*.62, 3, .04, p, 1, 2); spire(m, q, up*(.75+.25*cos(i*2.4)), down, .105, -p, 1, 2); } };
  tier(-.95, 2.08, 48, .42, .085, 5, 16, 2.7, 1.1); tier(.75, 1.28, 30, .32, -.13, 3, 12, 1.5, .7);
  gear(m, at(0, 1.95, 0), X, Y, .42, .72, 18, .05, t*.24, 1, 2); spokes(m, at(0, 1.95, 0), X, Y, .1, .43, 4, .05, t*.24, 2, 1); gear(m, at(0, -2.1, 0), X, Y, .72, 1.12, 26, .05, -t*.17, 1, 2); spokes(m, at(0, -2.1, 0), X, Y, .1, .73, 5, .06, -t*.17, 2, 1);
  const ax = norm([1, 0, .35*sin(t*.07)]), lean = .40+.05*sin(t*.09); for (let i = 0; i < m.n; i++) for (let v = 0; v < 18; v += 3) { const o = i*18+v, p = [m.d[o], m.d[o+1], m.d[o+2]], q = v < 9 ? add(C, turn(sub(p, C), ax, lean)) : turn(p, ax, lean); m.d[o] = q[0]; m.d[o+1] = q[1]; m.d[o+2] = q[2]; } // the whole movement leans toward the door
  for (const [r, ax, k, tip] of [[3.99, [1, 0, .25], .075, .5], [4.19, [-.35, 0, 1], -.055, 1.25]]) { const u = norm(ax), a = tip+t*k, v = turn([0, 1, 0], u, a); gear(m, C, u, v, r-.11, r, 40, .09, t*.03, 1, 2, .07); }
}
// ---------- Dyson: a star, a shell of collectors that opens in waves, and nine bands of them in orbit ----------
const SHELL = seeds(150), BANDS = Array.from({ length: 9 }, (_, k) => { const a = k*GA*1.7+.4, i = .25+1.15*rnd(k+3); return { n: norm([sin(i)*cos(a), cos(i), sin(i)*sin(a)]), r: 1.62+k*.105, w: (k%2 ? -1 : 1)*.42*(1.62/(1.62+k*.105))**1.5 }; });
function dyson(m, t) {
  const C = [0, 3.9, 0], q = norm([sin(t*.21), .7*sin(t*.13), cos(t*.21)]); orb(m, C, .20, 6); rod(m, [0, 7.95, 0], [0, 4.1, 0], .006, 4, 5);
  SHELL.forEach((s, i) => { const d = turn(s, [0, 1, 0], t*.05), open = smooth(.42+.75*sin(t*.5+3.2*dot(d, q)))*1.35, x0 = norm(cross([0, 1, .01], d)), y0 = cross(d, x0), y = lin([0, 0, 0], y0, cos(open), d, sin(open)); hex(m, lin(C, d, 1.25), y, x0, .185, 1, 2); });
  BANDS.forEach((b, k) => { const u = norm(cross(b.n, [.3, 1, .2])), v = cross(b.n, u), N = 26+k*2, P = a => lin([0, 0, 0], u, cos(a), v, sin(a));
    for (let i = 0; i < N; i++) { const a = i/N*TAU+t*b.w, d = P(a), e = cross(b.n, d), tip = .32*sin(t*.7+a*3+k), y = lin([0, 0, 0], b.n, cos(tip), d, sin(tip)); hex(m, lin(C, d, b.r), y, e, .105+.03*rnd(i+k*40), 1, 2); }
    for (let i = 0; i < 48; i++) { const p = P(i/48*TAU), q = P((i+1)/48*TAU); both(m, lin(C, p, b.r+.035, b.n, -.006), lin(C, q, b.r+.035, b.n, -.006), lin(C, q, b.r+.035, b.n, .006), lin(C, p, b.r+.035, b.n, .006), 4, 4); } });
}
// ---------- Threshold: thirty square mirrored frames to walk through. Their lower edges sink into slots in the floor. ----------
function threshold(m, t) {
  const S = 2, N = 30, L = 18.2, cy = 1.78, twist = .115*sin(t*.11)+.03*sin(t*.047+1);
  for (let i = 0; i < N; i++) { const x = (i-(N-1)/2)*L/(N-1), a = t*.09+(i-N/2)*twist+.35*sin(t*.23-i*.21), r = 1.86*sqrt(2), g = .15*sqrt(2), w = .075, p = (j, q, z) => [x+z, cy+q*sin(a+j*PI/2), q*cos(a+j*PI/2)];
    for (let j = 0; j < 4; j++) for (let s = 0; s < S; s++) { // short lengths: a long slanted bar has a big, mostly empty box round it, which slows the ray tracing
      const at = (q, z, e) => { const A = p(j, q, z), B = p(j+1, q, z), f = (s+e)/S; return [A[0]+(B[0]-A[0])*f, A[1]+(B[1]-A[1])*f, A[2]+(B[2]-A[2])*f]; }, R = r+g, q = (a, b, c, d, f) => quad(m, at(...a), at(...b), at(...c), at(...d), f);
      q([r, w, 1], [r, w, 0], [r, -w, 0], [r, -w, 1], 1); q([R, w, 0], [R, w, 1], [R, -w, 1], [R, -w, 0], 2); q([r, w, 0], [r, w, 1], [R, w, 1], [R, w, 0], i%2 ? 2 : 1); q([r, -w, 1], [r, -w, 0], [R, -w, 0], [R, -w, 1], i%2 ? 2 : 1); } }
}
// ---------- Leviathan: a long body of mirror scales swimming a circuit under the skylight ----------
function leviathan(m, t) {
  const R = 60, K = 16, span = 3.7, ph = -t*.15, path = u => { const f = ph+u*span, z = .12+.5*u; return [5.0*cos(f), 5.15+.45*sin(f*2+t*.1)+z*.62*sin(u*11-t*1.15), 4.1*sin(f)]; };
  const rad = u => .03+.98*(u < .13 ? sqrt(max(0, 1-((.13-u)/.13)**2)) : (1-((u-.13)/.87)**1.15)), fr = u => { const p = path(u), T = norm(sub(path(u-.004), path(u+.004))), s = norm(cross(T, [0, 1, 0])); return { p, T, s, v: cross(s, T) }; };
  for (let i = 0; i < R; i++) { const u = (i+.5)/R, { p, T, s, v } = fr(u), r = rad(u), len = .17, r2 = rad(min(1, u+.022)), flare = .035+.03*sin(t*1.3-u*16);
    for (let j = 0; j < K; j++) { const a = (j+(i%2)*.5)/K*TAU, h = PI/K*.94, on = (b, q, back) => lin(p, s, q*cos(b), v, q*.84*sin(b), T, -back), A = on(a-h*.55, r, -len*.5), B = on(a+h*.55, r, -len*.5), D = on(a+h, r2+flare, len*.32), E = on(a-h, r2+flare, len*.32), F = on(a, r2+flare*1.1, len*.78);
      const n = norm(cross(sub(B, A), sub(E, A))), o = lin([0, 0, 0], s, cos(a), v, sin(a)), k = dot(n, o) > 0; const tri = (x, y, z) => k ? m.tri(x, y, z, n, n, n, 1, 2) : m.tri(x, z, y, mul(n, -1), mul(n, -1), mul(n, -1), 1, 2); tri(A, B, D); tri(A, D, E); tri(E, D, F); }
    if (i%9 === 4) rod(m, lin(p, v, r*.8), [p[0], 7.9, p[2]], .0022, 4); }
  { const a0 = fr(.5/R), r0 = rad(.5/R), nose = lin(path(0), a0.T, .02), on = a => lin(a0.p, a0.s, r0*cos(a), a0.v, r0*.84*sin(a), a0.T, .03); for (let j = 0; j < K; j++) { const p = on((j+.04)/K*TAU), q = on((j+.96)/K*TAU), n = norm(cross(sub(p, nose), sub(q, nose))); dot(n, a0.T) > 0 ? m.tri(nose, p, q, n, n, n, 1, 2) : m.tri(nose, q, p, mul(n, -1), mul(n, -1), mul(n, -1), 1, 2); } }
  const fin = (u0, side, len, n, sweep, beat, chord) => { for (let k = 0; k < n; k++) { const f = k/(n-1), { p, T, s, v } = fr(u0), out = rad(u0)*.8+f*len, lift = beat*(f**1.4)*len, c = chord*(1-.72*f), q = lin(p, s, side*out, v, lift, T, -sweep*f*len), h = len/n*.46, g = lin([0, 0, 0], T, cos(.35*f), v, sin(.35*f)); both(m, lin(q, s, -h, g, c), lin(q, s, h, g, c*.95), lin(q, s, h, g, -c*.95), lin(q, s, -h, g, -c), 2, 1); } };
  for (const s of [1, -1]) { fin(.2, s, 1.5, 12, .75, .42*sin(t*1.15-1.2)-.12, .27); fin(.985, s, .85, 9, .8, .4*sin(t*1.15-10.6), .25); }
}
// ---------- Chimera: 440 folded mirrors that gather into an egg, a bird, a helix and a ring, and never stop to rest ----------
const NC = 440, FORMS = [
  (i, t) => { const y = 1-(i+.5)/NC*2, r = sqrt(1-y*y), a = i*GA+t*.12, n = [r*cos(a), y, r*sin(a)]; return [[n[0]*1.0, y*1.35, n[2]*1.0], n]; },
  (i, t) => { const flap = sin(t*1.25), Y = -2.2+.35*sin(t*.2), at = v => turn(turn(v, [1, 0, 0], .45), [0, 1, 0], Y), go = ([p, n]) => [at(p), at(n)]; if (i < 90) { const y = 1-(i+.5)/90*2, r = sqrt(1-y*y), a = i*GA, n = [r*cos(a), r*sin(a), y]; return go([[n[0]*.24, n[1]*.22-.12*flap, y*.85], n]); } if (i < 130) { const k = i-90, f = (k/8|0)/4, g = (k%8)/7-.5; return go([[g*(.25+f*.85), .05*f-.12*flap, -.85-f*.6], [.15*g, 1, .1]]); }
    const k = i-130, sd = k%2 ? 1 : -1, j = k>>1, f = ((j/8|0)+.5)/19.5, c = (j%8+.5)/8, x = .2+f*1.75, bend = .5*f**1.5*flap+.18*f*sin(t*1.25-1.1), ch = .62*(1-f*.72); return go([[sd*x*(1-.12*abs(flap)*f), bend*1.15+.12*f-.12*flap, .42-.75*f**1.8*.8-c*ch*1.25], norm([-sd*.75*flap*sqrt(f), 1, .12])]); },
  (i, t) => { const s = i%3, k = (i/3|0)/(NC/3), y = (k-.5)*3.0, a = k*TAU*1.6+t*.35; if (s < 2) { const b = a+s*PI; return [[.62*cos(b), y, .62*sin(b)], [cos(b), .15, sin(b)]]; } const q = ((i/3|0)%5-2)/2.6, l = floor((i/3|0)/5)*5/(NC/3), c = l*TAU*1.6+t*.35; return [[.62*q*cos(c), (l-.5)*3.0+.03, .62*q*sin(c)], [.2*sin(c), 1, -.2*cos(c)]]; },
  (i, t) => { const K = 11, a = (i/K|0)/(NC/K)*TAU+t*.1, b = (i%K)/K*TAU+a*2+t*.3, w = [cos(b)*cos(a), sin(b), cos(b)*sin(a)], p = [(1.12+.40*cos(b))*cos(a), .40*sin(b), (1.12+.40*cos(b))*sin(a)]; return [turn(p, [0, 0, 1], 1.2+.15*sin(t*.3)), turn(w, [0, 0, 1], 1.2+.15*sin(t*.3))]; }];
function chimera(m, t) {
  const C = [0, 2.35, 0], P = 13, c = t/P, k0 = floor(c)%4, k1 = (k0+1)%4, f = c-floor(c), A = FORMS[k0], B = FORMS[k1];
  for (let i = 0; i < NC; i++) { const late = .28*rnd(i+5), g = smooth((f-.42-late)/.30), [p, n] = A(i, t); let q = p, u = n; if (g > 0) { const [p1, n1] = B(i, t), sw = sin(g*PI); q = [0, 1, 2].map(j => mix(p[j], p1[j], g)); q = turn(q, [0, 1, 0], sw*(.9+.5*rnd(i))); q = mul(q, 1+.22*sw*(rnd(i+99)+.2)); u = add([0, 1, 2].map(j => mix(n[j], n1[j], g)), mul(norm([rnd(i+1)-.5, rnd(i+2)-.5, rnd(i+3)-.5]), sw*1.3)); }
    u = norm(add(u, [1e-3, 2e-3, 0])); const x = norm(cross(abs(u[1]) > .9 ? [0, 0, 1] : [0, 1, 0], u)), y = cross(u, x), s = .088, o = add(C, q), fold = .25+.12*sin(t*1.4+i), T = lin(o, y, s*1.15), L = lin(o, y, -s*1.15); for (const d of [1, -1]) { const w = lin(o, x, d*s*cos(fold), u, -s*sin(fold)), h = d > 0 ? norm(cross(sub(w, L), sub(T, L))) : norm(cross(sub(T, L), sub(w, L))); d > 0 ? m.tri(L, w, T, h, h, h, 1, 2) : m.tri(L, T, w, h, h, h, 1, 2); } }
}
// ---------- Event Horizon: a black mirror ball, a disc of shards that orbit faster the closer they are, and their light bent over the top ----------
const DISC = Array.from({ length: 620 }, (_, i) => { const r = 1.52+1.72*((i+.5)/620)**.72; return { r, a: i*GA, y: (rnd(i)-.5)*.10*(.4+r-1.5), s: .7+.6*rnd(i+9), w: .62*(1.52/r)**1.5, k: rnd(i+31) }; });
function horizon(m, t) {
  const C = [0, 3.35, 0], ax = [1, 0, 0], lean = .30+.05*sin(t*.09), F = v => turn(turn(v, ax, lean), [0, 0, 1], .13); orb(m, C, .80, 7);
  for (const q of DISC) { const a = q.a+t*q.w, d = [cos(a), 0, sin(a)], e = [-sin(a), 0, cos(a)], hot = q.k < .42*max(0, 2.75-q.r) ? 6 : 1, roll = .30*sin(a*2-t*.4+q.r*3)+.25*(q.k-.5), n = lin([0, 0, 0], d, -sin(roll), [0, 1, 0], cos(roll)), g = cross(e, n), L = .135*q.s*sqrt(q.r/1.6), w = .042*q.s, c = [d[0]*q.r, q.y+.05*sin(a*3+t*.5), d[2]*q.r], p = (u, v) => add(C, F(lin(c, e, u, g, v))); both(m, p(-L, -w*.4), p(L, -w), p(L, w), p(-L, w*.4), hot, hot === 1 ? 2 : hot); }
  for (let j = 0; j < 3; j++) for (let i = 0, N = 46+j*7; i < N; i++) { const a = i/N*TAU+t*(.42-.08*j)*(1), r = 1.00+j*.135, d = [cos(a), sin(a), 0], e = [-sin(a), cos(a), 0], tip = .55+.35*sin(a*2+t*.6+j), g = lin([0, 0, 0], d, cos(tip), [0, 0, 1], sin(tip)), L = TAU*r/N*.43, w = .05, p = (u, v) => lin(C, d, r, e, u, g, v); both(m, p(-L, -w), p(L, -w), p(L, w), p(-L, w), 1, 2); }
  const N = 64, r = .90; for (let i = 0; i < N; i++) { const p = b => add(C, [r*cos(b), r*sin(b), 0]), a = i/N*TAU, b = (i+1)/N*TAU; rod(m, p(a), p(b), .011, 6); }
}
// ---------- Tesseract: a cube with one more dimension than the room has, turning through itself ----------
const V4 = Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3].map(k => i>>k&1 ? 1 : -1)), E4 = [], F4 = []; for (let i = 0; i < 16; i++) for (let a = 0; a < 4; a++) { if (!(i>>a&1)) E4.push([i, i|1<<a]); for (let b = a+1; b < 4; b++) if (!(i>>a&1) && !(i>>b&1)) F4.push([i, i|1<<a, i|1<<a|1<<b, i|1<<b]); }
function tesseract(m, t) {
  const C = [0, 2.25, 0], sp = (v, a, b, w) => { const c = cos(w), s = sin(w), x = v[a]; v[a] = c*x-s*v[b]; v[b] = s*x+c*v[b]; }, P = V4.map(q => { const v = [...q]; sp(v, 0, 3, t*.21); sp(v, 1, 2, t*.13+.5); sp(v, 0, 1, .4+t*.05); sp(v, 2, 3, .35*sin(t*.11)); const k = 1.72/(3.35-v[3]); return { p: add(C, [v[0]*k, v[1]*k, v[2]*k]), k }; });
  for (const [a, b] of E4) { const A = P[a], B = P[b], x = norm(sub(B.p, A.p)), u = norm(cross(x, abs(x[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(x, u), r0 = .015*A.k, r1 = .015*B.k, q = (o, r, i) => lin(o, u, r*[1, -1, -1, 1][i], v, r*[1, 1, -1, -1][i]); for (let i = 0; i < 4; i++) { const j = (i+1)%4; quad(m, q(A.p, r0, i), q(A.p, r0, j), q(B.p, r1, j), q(B.p, r1, i), 6, 6); } }
  for (const f of F4) { const p = f.map(i => P[i].p), c = mul(p.reduce((s, q) => add(s, q)), .25), q = p.map(x => add(c, mul(sub(x, c), .74))); both(m, q[0], q[1], q[2], q[3], 2, 1); }
}
export const COSMIC = [
  { id: 'horologium', name: 'Horologium', build: horologium, accent: 'Gold', blurb: 'A clock movement the size of a house, floating free of any clock. Two great wheels drive eight smaller ones, tooth in tooth, and each small wheel carries a slowly turning tower. Two giant hoops swing round the whole.' },
  { id: 'dyson', name: 'Dyson', build: dyson, finish: 'Gold', accent: 'Silver', blurb: 'A star caught by its own collectors. A shell of 150 hexagonal mirrors opens and shuts in waves, inside nine orbiting bands. The star is the only lamp in the room, so every gap sends light sweeping over the walls.' },
  { id: 'threshold', name: 'Threshold', build: threshold, accent: 'Dichroic', blurb: 'Thirty mirrored frames to walk through. The tunnel winds up, runs straight and winds the other way, with cold light on one side and warm light on the other.' },
  { id: 'leviathan', name: 'Leviathan', build: leviathan, accent: 'Dichroic', blurb: 'Over nine hundred mirror scales make one long animal, swimming a slow circuit under slatted sunlight. Every beat of the tail runs down the body and out across the walls.' },
  { id: 'chimera', name: 'Chimera', build: chimera, accent: 'Copper', blurb: 'Four hundred and forty folded mirrors that cannot settle on a shape. They gather into an egg, burst into a bird, wind into a helix, close into a ring and begin again.' },
  { id: 'horizon', name: 'Event Horizon', build: horizon, glow: [9, 3.9, 1.15], finish: 'Gold', accent: 'Copper', blurb: 'A black mirror ball wrapped in a disc of 620 shards. The nearer a shard is, the faster it orbits, as things do round a black hole. A second halo stands upright, like light bent over the top. The innermost shards burn.' },
  { id: 'tesseract', name: 'Tesseract', build: tesseract, glow: [2.3, 4.0, 5.6], accent: 'Dichroic', blurb: 'The shadow of a four-dimensional cube. As it turns in a direction we cannot point to, the inside becomes the outside and the outside folds back in. Its edges glow, and mirrored panes carry the glow inward.' },
];
