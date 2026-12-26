// Five free-outline pieces, each driven by 1-3 motors through a mechanism that is solved exactly every frame.
// Material slots: 1 mirror face, 2 mirror reverse/accent, 3 plates, 4 dark steel, 8 cams & driven parts, 9 moving links, 10 fixed printed parts, 11 aluminium, 12 steel
import { V } from './mesh.js';
import * as K from './parts.js';
const { part, journal, stl } = K, { add, sub, mul, cross, norm, dot } = V, { sin, cos, PI, asin, acos, atan2, hypot, sqrt, min, max, abs, round, floor } = Math;
const P = (key, label, min, max, step, value, group) => ({ key, label, min, max, step, value, group }), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], D = PI/180, mm = .001;
const h01 = i => { const x = sin(i*127.1+11.7)*43758.5453; return x-floor(x); };
const lift = [{ m: .3, c: .15, r: .07, f: -.1 }]; // exploded-view offsets: mirrors, carriers, rods, fixed frame

// Four-bar solution shared by the cam drives. Pivot at the origin, crank arm radius r along +x when theta=0 and moving toward -z as theta grows.
// The rod's other end is at (X, ey, -D). Returns theta, or NaN if the linkage cannot close.
export function rocker(r, Xc, ey, Dz, L) { const H = hypot(Dz, Xc), k = (r*r+Xc*Xc+Dz*Dz+ey*ey-L*L)/(2*r*H); return abs(k) > 1 ? NaN : asin(k)-atan2(Xc, Dz); }
const frame = th => [[cos(th), 0, -sin(th)], Y, [sin(th), 0, cos(th)]];

// Mirror surface errors of a real build: alignment + gentle sheet waviness, as a tilt of the normal
function flawed(n, i, a, b, amt) { if (!amt) return n; const k = amt*D; return norm([n[0]+k*(1.2*(h01(i)-.5)+.5*sin(a*19+i*2.3)+.3*sin(a*47+b*31+i)), n[1]+k*(.9*(h01(i+99)-.5)+.45*sin(a*23+i*1.7)), n[2]]); }
const show = (v, side) => v.mirrors === 'Shown' || (v.mirrors === 'Half' && side);

// ================= 1. flat gears =================
// A row of equal gears lies flat on the wall, one behind each strip, each meshing with the next. A ball stud on the gear face
// sits in a fork behind the strip axis: tan(angle) = e cos(phase) / h. Lengths in mm from the wall.
export const FG = { teeth: 50, h: 10, deck: 3, g0: 4, g1: 9, zs: 23, off: 4, ball: 2.4, post: 31 }; const RP = 360/350*D; // 7 pin holes against 50 teeth: hole + tooth choice places a phase in 1.03 degree steps
// Where gear i is assembled so its ball leads the first by `want`: tooth shift for the gear, and the ball's true lead
function seat(i, want) { const sg = i%2 ? -1 : 1, half = i%2 ? PI/FG.teeth : 0, k = round((sg*want-half)/RP); let j = 0; for (let n = 0; n < 7; n++) if ((((k-50*n)%7)+7)%7 === 0) j = (k-50*n)/7; return { sg, lead: sg*(half+k*RP), turn: half+j*7.2*D }; }
const flatAngle = (e, f) => Math.atan2(e*cos(f), FG.h);
function flatState(p, t, g) {
  const phi = [p.m1*D+t*.55, p.m2*D+t*.55*p.ratio], step = [p.wave1*2*PI/g.xs.length, p.wave2*2*PI/g.xs.length];
  return g.xs.map((_, i) => [0, 1].map(s => { const w = seat(i, i*step[s]), f = phi[s]+w.lead; return { f, th: flatAngle(p.e, f), sg: w.sg, spin: w.sg*phi[s]+w.turn }; }));
}
const midGear = g => floor(g.xs.length/2);
function buildFlat(m, p, t, ctx, g) {
  const v = ctx.view, E = v.explode, st = flatState(p, t, g), q = v.lod, O = lift[0], zs = FG.zs*mm, k0 = midGear(g), xm = (g.xs[0]+g.xs.at(-1))/2;
  if (v.fast && !p.panel) g.spine.forEach((ys, s) => g.xs.forEach((x, i) => { // playing on the wall: plain stand-ins, only glimpsed between the strips
    m.tube([x, ys, FG.g0*mm], [x, ys, FG.g1*mm], g.pitch*.49, 8, 16); m.tube([x, ys-.036, zs], [x, ys+.036, zs], .003, 9, 6);
    for (const d of [-1, 1]) m.tube([x, ys+d*FG.post*mm, FG.deck*mm], [x, ys+d*FG.post*mm, zs], .003, 10, 6); }));
  if (!v.fast) {
    const gear = part(K.flatGear, { teeth: FG.teeth, e: p.e, t: FG.g1-FG.g0, q }), hub = part(K.forkHub, { e: p.e, off: FG.off, q }), post = part(K.post, { zs: FG.zs, deck: FG.deck, q }), wm = part(K.wormScrew, { q });
    g.spine.forEach((ys, s) => {
      g.xs.forEach((x, i) => {
        const { f, th, sg, spin } = st[i][s], a = sg*f, [A, , C] = frame(th), zg = O.r*E*.8;
        m.inst(gear, [x, ys, FG.g0*mm+zg], [cos(spin), sin(spin), 0], [-sin(spin), cos(spin), 0], Z, 8);
        m.tube([x, ys, FG.deck*mm], [x, ys, (FG.g1+.8)*mm+zg], .0015, 12, 6);
        const b = [x+p.e*mm*cos(a), ys+p.e*mm*sin(a)], zb = (FG.zs-FG.h)*mm+zg; m.tube([...b, FG.g1*mm+zg], [...b, zb], .0013, 12, 6); m.tube([...b, zb-.0023], [...b, zb+.0023], .0021, 12, 8);
        m.inst(hub, [x, ys, zs+O.c*E], A, Y, C, 9); m.tube([x, ys-.036, zs+O.c*E], [x, ys+.036, zs+O.c*E], .0015, 12, 6);
        for (const d of [-1, 1]) m.inst(post, [x, ys+d*(i === k0 && d > 0 ? 52 : FG.post)*mm, O.f*E], X, Y, Z, 10);
      });
      const a = 70*D, c = [g.xs[k0]+.030*cos(a), ys+.030*sin(a), .0065], u = [-sin(a), cos(a), 0], w = cross(Z, u); // worm on the rim, motor lying flat behind the strips
      m.inst(wm, c, w, Z, u, 8); m.box(add(c, mul(u, .0135)), [.004, .0045, .0045], 12);
      const bar = (from, to, hw, hz, mat) => { const n = Float32Array.from(K.extrude(K.rect(-hw, -hz, hw, hz), [], from, to)); m.inst(n, c, w, Z, u, mat); }; bar(15, 25, 6, 5, 11); bar(25, 40, 6, 5, 4); bar(40, 45, 6, 5, 3);
    });
  }
  // the backing board is also the chassis: it follows the outline, just inside it
  if (p.panel || !v.wall) { const pts = g.board ?? [], k = 40, x0 = g.xs[0]-g.pitch*.3, x1 = g.xs.at(-1)+g.pitch*.3, ins = .014; if (!g.board) for (let i = 0; i <= k; i++) { const x = x0+(x1-x0)*i/k; pts.push([x, (g.body ?? g.lo)(x)+ins]); } if (!g.board) for (let i = k; i >= 0; i--) { const x = x0+(x1-x0)*i/k; pts.push([x, g.hi(x)-ins]); } m.inst(Float32Array.from(K.plate(pts, [], FG.deck)), [0, 0, O.f*E], X, Y, Z, 3); }
  const [ya, yb] = [g.spine[1], g.spine[0]], hw = g.pitch*p.fill/2, off = FG.off*mm;
  g.xs.forEach((x, i) => {
    if (!show(v, x < xm)) return; const a0 = st[i][1].th, a1 = st[i][0].th;
    const f = (u, w) => { const xu = x+(u-.5)*2*hw, lo = g.lo(xu), y = lo+w*(g.hi(xu)-lo), k = min(1, max(0, (y-ya)/(yb-ya))), a = a0+(a1-a0)*k, s = (u-.5)*2*hw; return [x+s*cos(a)+off*sin(a), y, zs+O.m*E+off*cos(a)-s*sin(a)]; };
    const zone = g.zone ? g.zone(x) : null, lo = g.lo(x), H = g.hi(x)-lo, w = zone ? [0, ...zone.map(y => min(1, max(0, (y-lo)/H))), 1] : [0, 1];
    for (let k = 0; k+1 < w.length; k++) if (w[k+1]-w[k] > .004) { const n0 = m.n, nv = max(2, round((w[k+1]-w[k])*H/.05)); m.grid(1, nv, (u, z) => f(u, w[k]+z*(w[k+1]-w[k])), k%2 ? 2 : 1, g.back ?? 2); wobble(m, n0, i, v.flaw); }
  });
}
function wobble(m, n0, i, amt) { if (!amt) return; const d = m.d; for (let t = n0; t < m.n; t++) for (let k = 0; k < 3; k++) { const o = t*18+k*3, q = o+9, n = flawed([d[q], d[q+1], d[q+2]], i, d[o+1], d[o], amt); d[q] = n[0]; d[q+1] = n[1]; d[q+2] = n[2]; } }
const sd2 = (p, a, b) => { const vx = b[0]-a[0], vy = b[1]-a[1], t = min(1, max(0, ((p[0]-a[0])*vx+(p[1]-a[1])*vy)/(vx*vx+vy*vy))); return hypot(p[0]-a[0]-t*vx, p[1]-a[1]-t*vy); };
function segGap(a, b, c, d) { const s = (p, q, r) => (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]); if (s(a, b, c)*s(a, b, d) < 0 && s(c, d, a)*s(c, d, b) < 0) return -1; return min(sd2(a, c, d), sd2(b, c, d), sd2(c, a, b), sd2(d, a, b)); }
function analyseFlat(p, g) {
  let gap = 9, tw = 0, back = 9; const hw = g.pitch*p.fill/2, off = FG.off*mm, N = 24, span = g.spine[0]-g.spine[1], top = Math.atan2(p.e, FG.h);
  const sh = g.sheet ?? { t: .001, G: 1.1e9 }, k = sh.G*2*hw*sh.t**3/3/span, U = Array.from({ length: N }, () => new Float64Array(N)); let ball = 0, front = 0;
  const seg = (x, a) => [[x+off*sin(a)-hw*cos(a), off*cos(a)+hw*sin(a)], [x+off*sin(a)+hw*cos(a), off*cos(a)-hw*sin(a)]];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const s = flatState({ ...p, m1: i/N*360, m2: j/N*360 }, 0, g);
    s.forEach(([a, b], n) => { const d = a.th-b.th; tw = max(tw, abs(d)); U[i][j] += k*d*d/2; for (const q of [a, b]) { ball = max(ball, k*abs(d)*cos(q.th)/(FG.h*mm)); for (const e of seg(0, q.th)) { back = min(back, FG.zs*mm+e[1]); front = max(front, FG.zs*mm+e[1]); } }
      if (n) for (const f of [0, .5, 1]) { const z = q => q[1].th+(q[0].th-q[1].th)*f; gap = min(gap, segGap(...seg(0, z(s[n-1])), ...seg(g.pitch, z(s[n])))); } }); }
  let T = 0; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) T = max(T, abs(U[(i+1)%N][j]-U[i][j])/(2*PI/N), abs(U[i][(j+1)%N]-U[i][j])/(2*PI/N));
  const fr = g.xs.length*(p.e*mm*.64+.004*.25), clear = back-FG.g1*mm-.0005, lim = .44; // assumed 1 N drag per ball, plus 0.25 N at each bearing
  return { ok: gap > .0008 && clear > .001 && T+fr < lim, depth: front, rows: [['Motors', '2'], ['Depth from the wall', `${(front*1000+.5).toFixed(0)} mm`], ['Strip swing', `±${(top/D).toFixed(0)}°`], ['Most twist in a strip', `${(tw/D).toFixed(0)}°`], ['Closest gap between strips', `${(gap*1000).toFixed(1)} mm`], ['Strip edge to gears', `${(clear*1000).toFixed(1)} mm`], ['Worst load on a ball', `${ball.toFixed(1)} N`], ['Torque per row (est.)', `${(T+fr).toFixed(2)} of ${lim} N·m`]], gap };
}
function flatBOM(p, g) {
  const N = g.xs.length, dim = ((g.hiMax ?? .8)-(g.loMin ?? -.8)).toFixed(2);
  const see = `Print file is in the ${g.sheet ? 'Reed 3D' : 'test rig'} model`; // the rig holds the checked parts; the shapes drawn here are simplified
  return { print: [[2*N, `Gear, all the same. ${see}`], [2*N, `Mirror carrier with fork. ${see}`], [2*N, `Gear keeper. ${see}`], [2, `Worm. ${see}`]],
    buy: [[N, `Mirror strip ${(g.pitch*p.fill*1000).toFixed(0)} mm wide, up to ${dim} m`, g.sheet?.name ?? '1 mm acrylic, silver one side and gold the other, laser cut'], [1, 'Backing board', '3 mm aluminium composite, cut to the outline, matt black. It is also the chassis'], [2, 'N20 gearmotor with encoder, 12 V, 150:1', '12 x 10 mm body, 3 mm D shaft. Grease the worm: dry, it wastes most of the motor\u2019s effort'], [2*N, 'Ball stud, 4.8 mm ball, M3 x 6 thread', 'RC steering part, screws into the gear'], [2*N, 'M3 x 30 cap screw and nut', 'Strip pivot'], [2, 'Hall switch and 4 x 2 mm magnet', 'Home position for each row'], [1, 'ESP32, TB6612 motor driver, 12 V supply, 5 V converter', '']] };
}
const flatParams = (e, w1, w2, ratio) => [P('e', 'Swing crank (mm)', 2.5, 6, .1, e, 'drive'), P('m1', 'Upper motor (°)', 0, 360, 1, 0, 'drive'), P('m2', 'Lower motor (°)', 0, 360, 1, 0, 'drive'), P('ratio', 'Lower speed ratio', -2, 2, .05, ratio, 'drive'), P('wave1', 'Waves on upper row', -4, 4, .05, w1, 'drive'), P('wave2', 'Waves on lower row', -4, 4, .05, w2, 'drive')];
const flat = (geo, cy, extra) => ({ machine: 'Flat gears', dof: 2, view: { close: { eye: [.62, cy+.2, 3.62], at: [.3, cy-.02, 3.14], fov: 34 } },
  how: 'Two rows of flat gears lie against the wall, one gear behind each strip, each turning the next. A ball on the gear face sits in a fork on the back of the strip and swings it as it goes round. Each ball starts a little further on than its neighbour, so one small motor sends a wave along the row. The gap between the two rows\u2019 waves twists the strips.',
  build: (m, p, t, c) => buildFlat(m, p, t, c, geo(p)), analyse: p => analyseFlat(p, geo(p)), bom: p => flatBOM(p, geo(p)), posts: p => [-.3, .3], ...extra });
const row = (n, pitch) => Array.from({ length: n }, (_, i) => (i-(n-1)/2)*pitch);

// ================= 2. joystick plate =================
const JP = { Lr: .045, plate: .062, h: .027, crank: 22, rod: 64 }; JP.front = JP.plate+JP.Lr;
const inside = (pt, poly) => { let c = false; for (let i = 0, j = poly.length-1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0]-a[0])*(pt[1]-a[1])/(b[1]-a[1])+a[0]) c = !c; } return c; };
function pose(p, t) { return { x: (p.jx+p.play*5.5*sin(t*.62))*mm, y: (p.jy+p.play*5*sin(t*.47+1.1))*mm, w: (p.jw+p.play*.5*sin(t*.35+.4))*D }; }
const move = (s, q) => [s.x+cos(s.w)*q[0]-sin(s.w)*q[1], s.y+sin(s.w)*q[0]+cos(s.w)*q[1]];
function aim(s, tile) { const h = move(s, [tile.x+tile.ox, tile.y+tile.oy]), dx = h[0]-tile.x, dy = h[1]-tile.y, l2 = JP.Lr**2-dx*dx-dy*dy; return { n: norm([-dx, -dy, sqrt(max(1e-8, l2))]), d: hypot(dx, dy), hole: h }; }
function crankSolve(c, s) { // crank hub is fixed to the wall; coupler joins its pin to the plate
  const pin = move(s, c.q), vx = pin[0]-c.b[0], vy = pin[1]-c.b[1], d = hypot(vx, vy), r = JP.crank*mm, l = JP.rod*mm, k = (r*r+d*d-l*l)/(2*r*d); if (abs(k) > 1) return { bad: true, a: 0, pin, trans: 0 };
  const a = atan2(vy, vx)+acos(k), e = [c.b[0]+r*cos(a), c.b[1]+r*sin(a)], u = [(pin[0]-e[0])/l, (pin[1]-e[1])/l]; return { a, e, pin, u, trans: abs(-sin(a)*u[0]+cos(a)*u[1]) };
}
const mside = c => c.b[1] < 0 ? -1 : 1, motorSeg = c => { const o = mside(c); return [[c.b[0]+o*.007, c.b[1]+o*.016], [c.b[0]+o*.010, c.b[1]-o*.042]]; }; // worm gearbox + can as a 16 mm radius capsule
// smallest free space between the crank gear and an upright/spring from a to b (r = 6 / 4.5 mm), over the full travel
function clearOf(cr, a, b, spring) { let d = 9; for (const c of cr) { if (!spring) { const [p, q] = motorSeg(c); d = min(d, segGap(p, q, a, [b[0]+1e-6, b[1]+1e-6])-.016-.006); }
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const w of [-.5, .5]) { const k = crankSolve(c, { x: x*5.5*mm, y: y*5*mm, w: w*D }); if (k.bad) return -1; const e2 = [b[0]+1e-6, b[1]+1e-6], r = spring ? .0045 : .006; d = min(d, segGap(k.e, k.pin, a, e2)-.007-r, segGap(c.b, k.e, a, e2)-.011-r); } } return d; }
function layoutJoy(g) { // choose where standoffs and cranks can go without hitting a mirror socket
  const T = g.tiles, box = T.reduce((b, k) => [min(b[0], k.x), max(b[1], k.x), min(b[2], k.y), max(b[3], k.y)], [9, -9, 9, -9]), C = [];
  for (let x = box[0]; x <= box[1]; x += .012) for (let y = box[2]; y <= box[3]; y += .012) if (inside([x, y], g.outline)) { let d = 9; for (const k of T) d = min(d, hypot(k.x+k.ox-x, k.y+k.oy-y), hypot(k.x-x, k.y-y)); let e = 9; for (let i = 0; i < g.outline.length; i++) e = min(e, sd2([x, y], g.outline[i], g.outline[(i+1)%g.outline.length])); C.push([x, y, d, e]); }
  const near = (t, c, e, used, sep, free = () => true) => C.filter(k => k[2] >= c && k[3] >= e && used.every(u => hypot(u[0]-k[0], u[1]-k[1]) > sep)).sort((a, b) => hypot(a[0]-t[0], a[1]-t[1])-hypot(b[0]-t[0], b[1]-t[1])).find(free);
  const cr = [], st = []; for (const a of g.cranks) { const q = near(a, .013, .02, cr, .15); if (q) { const n = norm([q[0]-g.mid[0], q[1]-g.mid[1], 0]), tan = [-n[1], n[0]]; cr.push(Object.assign([q[0], q[1]], { q: [q[0], q[1]], b: [q[0]-n[0]*JP.crank*mm-tan[0]*JP.rod*mm, q[1]-n[1]*JP.crank*mm-tan[1]*JP.rod*mm] })); } }
  for (const a of g.stand) { const q = near(a, .035, .035, [...cr, ...st], .07, k => clearOf(cr, k, k) > .012); if (q) st.push([q[0], q[1]]); }
  const sp = []; for (const x of [-.22, .22]) { const q = near([g.mid[0]+x, g.mid[1]+.02], .012, .03, [...cr, ...st, ...sp], .06, k => clearOf(cr, k, [k[0], k[1]+.12], true) > .01 && st.every(u => sd2(u, k, [k[0], k[1]+.12]) > .03)); if (q) sp.push([q[0], q[1]]); }
  return { cr, st, sp };
}
const joyCache = new Map(), joyGeo = (id, make) => p => { const k = id+JSON.stringify(Object.entries(p).filter(([k]) => !/^j|play/.test(k))); if (!joyCache.has(k)) { if (joyCache.size > 20) joyCache.clear(); const g = make(p); Object.assign(g, layoutJoy(g)); joyCache.set(k, g); } return joyCache.get(k); };
const holesOf = (g, back) => [...g.tiles.map(k => back ? { x: k.x+k.ox, y: k.y+k.oy, r: .0041, n: 6 } : { x: k.x, y: k.y, r: .0101, n: 8 }), ...(back ? [...g.st.map(k => ({ x: k[0], y: k[1], r: .029, n: 14 })), ...g.cr.map(c => ({ x: c.q[0], y: c.q[1], r: .0026, n: 6 }))] : g.st.map(k => ({ x: k[0], y: k[1], r: .0026, n: 6 })))];
function buildJoy(m, p, t, ctx, g) {
  const v = ctx.view, E = v.explode, q = v.lod, s = pose(p, t), O = lift[0], ca = cos(s.w), sa = sin(s.w);
  g.pb ??= Float32Array.from(K.plate(g.outline, holesOf(g, true), 6)); g.pf ??= Float32Array.from(K.plate(g.outline, holesOf(g, false), 6));
  const zP = JP.plate-.003+O.r*E*.6, zF = JP.front-.003+O.c*E;
  g.pq ??= Float32Array.from(K.plate(g.outline, [], 6)); if (!v.fast) m.inst(g.pb, [s.x, s.y, zP], [ca, sa, 0], [-sa, ca, 0], Z, 9); m.inst(v.fast ? g.pq : g.pf, [0, 0, zF], X, Y, Z, 3);
  for (const k of g.st) m.tube([k[0], k[1], .001], [k[0], k[1], zF], .006, 11, 10);
  if (!v.fast) for (const k of g.sp) { const h = move(s, k), hook = [k[0], k[1]+.12, .044]; m.tube([h[0], h[1], .044], [h[0], h[1], zP+.008], .002, 12, 6); m.tube([h[0], h[1], .044], hook, .0012, 12, 5); const a = [h[0], h[1]+.02, .044], b = [hook[0], hook[1]-.015, .044]; for (let i = 0; i < 9; i++) m.tube(add(a, mul(sub(b, a), i/9)), add(a, mul(sub(b, a), (i+.6)/9)), .0045, 12, 7); m.tube(hook, [hook[0], hook[1], .001], .0025, 12, 6); } // counterbalance springs
  const wm = K.worm.c || (K.worm.c = Object.fromEntries(Object.entries(K.worm()).map(([k, a]) => [k, Float32Array.from(a)]))), ck = part(K.crank, { r: JP.crank, q }), cp = part(K.coupler, { L: JP.rod, q });
  if (!v.fast) for (const c of g.cr) { const a = crankSolve(c, s); if (a.bad) continue; const u = [cos(a.a), sin(a.a), 0], w = [-u[1], u[0], 0], b = [c.b[0], c.b[1]];
    const o = mside(c); for (const [k, mat] of [['body', 4], ['gear', 11], ['shaft', 12]]) m.inst(wm[k], [...b, .002+O.f*E], [o, 0, 0], [0, o, 0], Z, mat);
    m.inst(ck, [...b, .031+O.r*E*.2], u, w, Z, 8); m.inst(cp, [a.e[0], a.e[1], .0402+O.r*E*.3], [a.u[0], a.u[1], 0], [-a.u[1], a.u[0], 0], Z, 9);
    m.tube([a.e[0], a.e[1], .030], [a.e[0], a.e[1], .049+O.r*E*.3], .0025, 12, 6); m.tube([a.pin[0], a.pin[1], .038+O.r*E*.3], [a.pin[0], a.pin[1], zP+.008], .0025, 12, 6); m.tube([a.pin[0], a.pin[1], .047+O.r*E*.3], [a.pin[0], a.pin[1], zP], .005, 11, 8); }
  const ba = part(K.ball, { R: 7, q: q*.8 }), bt = part(K.ball, { R: 4, q: q*.6 }), so = part(K.socket, { q: q*.8 }), cu = part(K.cup, { R: 14, q: q*.8 }), cs = part(K.cup, { R: 9, q: q*.8 });
  g.tiles.forEach((k, i) => {
    const a = aim(s, k), N = a.n, U = norm(cross(Y, N)), W = cross(N, U), c = [k.x, k.y, JP.front], at = (d, e = 0) => add(add(c, mul(N, d)), [0, 0, e*E]);
    if (!v.fast) { m.inst(so, [k.x, k.y, JP.front+O.c*E], X, Y, Z, 10); m.tube(at(-JP.Lr-.006, O.c), at(JP.h-.004, O.c), .002, 12, 5); m.inst(ba, at(0, O.c), U, W, N, 9); m.inst(bt, at(-JP.Lr, O.c), U, W, N, 9); m.inst(k.r > .024 ? cu : cs, at(JP.h-.011, O.c), U, W, N, 9); }
    if (!show(v, k.x < g.mid[0])) return;
    const f = at(JP.h+.0005, O.m), n = g.sides(k), pt = (j, z = 0) => { const b = g.rot+(k.rot || 0)+j/n*2*PI; return add(add(f, mul(N, z)), add(mul(U, k.r*cos(b)), mul(W, k.r*sin(b)))); }, fl = p => flawed(N, i, p[0], p[1], v.flaw);
    const bow = v.flaw*.35*D; for (let j = 0; j < n; j++) { const A = pt(j, .003), B = pt(j+1, .003), rn = p => norm(add(fl(p), mul(norm(sub(p, f)), bow))); m.tri(add(f, mul(N, .003)), A, B, fl(f), rn(A), rn(B), k.accent ? 2 : 1, 0); const o = norm(sub(mul(add(A, B), .5), f)); m.tri(pt(j), B, A, o, o, o, 0); m.tri(pt(j), pt(j+1), B, o, o, o, 0); }
    m.flat(Array.from({ length: n }, (_, j) => pt(-j)), 0);
  });
}
function analyseJoy(p, g) {
  let tilt = 0, gap = 9, bad = 0, tr = 1, M = 0, sock = 9; for (const k of g.tiles) M += k.area*.003*1190+.012; const A = g.areaM2, plateKg = A*.006*600;
  const near = []; g.tiles.forEach((a, i) => g.tiles.forEach((b, j) => { if (j > i && hypot(a.x-b.x, a.y-b.y) < (a.r+b.r)*1.6) near.push([i, j]); }));
  const corners = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const w of [-1, 0, 1]) corners.push({ x: x*5.5*mm, y: y*5*mm, w: w*.5*D });
  corners.push({ x: p.jx*mm, y: p.jy*mm, w: p.jw*D });
  for (const s of corners) { const a = g.tiles.map(k => aim(s, k)); a.forEach(q => { tilt = max(tilt, asin(min(1, q.d/JP.Lr))); if (q.d >= JP.Lr) bad++; });
    for (const [i, j] of near) { const A = g.tiles[i], B = g.tiles[j], ax = A.x+a[i].n[0]*JP.h, ay = A.y+a[i].n[1]*JP.h, bx = B.x+a[j].n[0]*JP.h, by = B.y+a[j].n[1]*JP.h; gap = min(gap, hypot(ax-bx, ay-by)-A.in-B.in); }
    for (const c of g.cr) { const q = crankSolve(c, s); if (q.bad) bad++; tr = min(tr, q.trans); }
    for (const k of g.st) { const h = move(s, k); sock = min(sock, .029-.006-hypot(h[0]-k[0], h[1]-k[1])); } }
  let clash = 9; for (const k of g.st) clash = min(clash, clearOf(g.cr, k, k)); for (const k of g.sp) clash = min(clash, clearOf(g.cr, k, [k[0], k[1]+.12], true));
  const F = 9.81*(plateKg+M*JP.h/JP.Lr)*.35, T = F*JP.crank*mm/2; // springs set to carry the weight; 35% left for friction and spring mismatch, shared by two cranks at worst
  return { ok: !bad && gap > 0 && sock > 0 && clash > .002 && tr > .35 && tilt < 28*D && T < .5 && g.sp.length === 2 && g.cr.length === 3 && g.st.length >= 3, rows: [['Motors', '3'], ['Mirror tilt, furthest', `${(tilt/D).toFixed(0)}° (sockets allow 28°)`], ['Closest gap between mirrors', `${(gap*1000).toFixed(1)} mm`], ['Space around the cranks', `${(clash*1000).toFixed(0)} mm`], ['Weakest crank angle', `${(asin(tr)/D).toFixed(0)}° (90° is best)`], ['Moving weight', `${(plateKg+M).toFixed(1)} kg`], ['Torque per crank (est.)', `${T.toFixed(2)} of 0.55 N·m`]], bad, gap, torque: T, tr, sock, cr: g.cr.length, st: g.st.length };
}
function joyBOM(p, g) {
  const N = g.tiles.length, big = g.tiles.filter(k => k.r > .024).length;
  return { print: [[N, 'Front ball, 14 mm', 'ball-14', () => K.ball({ R: 7, q: 4 })], [N, 'Tail ball, 8 mm', 'ball-8', () => K.ball({ R: 4, q: 4 })], [N, 'Snap socket', 'socket', () => K.socket({ q: 4 })], [big, 'Mirror cup, 28 mm', 'cup-28', () => K.cup({ R: 14, q: 4 })], ...(N-big ? [[N-big, 'Mirror cup, 18 mm', 'cup-18', () => K.cup({ R: 9, q: 4 })]] : []), [3, 'Crank', 'crank', () => K.crank({ r: JP.crank, q: 4 })], [3, 'Coupler', 'coupler', () => K.coupler({ L: JP.rod, q: 4 })]],
    cut: [['Moving plate, 6 mm birch ply', 'moving-plate', () => svg(g, true)], ['Front plate, 6 mm birch ply', 'front-plate', () => svg(g, false)], ['Mirror tiles, 3 mm acrylic', 'mirror-tiles', () => svg(g, null)]],
    buy: [[N, `Mirror tiles, ${round(min(...g.tiles.map(k => k.r))*2000)} to ${round(max(...g.tiles.map(k => k.r))*2000)} mm`, '3 mm acrylic mirror, laser cut'], [2, '6 mm birch ply plate', 'Laser or CNC cut, painted. Join panels over 0.9 m'], [N, 'M4 threaded rod, 80 mm', `Cut from 1 m lengths, ${Math.ceil(N*.08)} needed`], [2*N, 'M4 nut', 'Locks each ball; one more sits in the cup'], [3, 'JGY-370 worm gearmotor, 12 V 10 rpm', '46 x 32 x 25 mm gearbox, 6 mm D shaft, self-locking'], [2, 'Extension spring', 'Set to carry the plate weight, about half each'], [g.st.length, 'M5 standoff, 105 mm', '12 mm aluminium tube over threaded rod'], [6, 'M5 shoulder screw + nylon washer', 'Crank and coupler joints'], [3, 'AS5600 magnetic angle sensor', 'Reads each crank so the plate can be positioned'], [1, 'ESP32, 2 x dual motor driver, 12 V 3 A supply', '']] };
}
function svg(g, back) { const o = g.outline, xs = o.map(k => k[0]), ys = o.map(k => k[1]), x0 = min(...xs)*1000-5, y1 = max(...ys)*1000+5, W = (max(...xs)-min(...xs))*1000+10, H = (max(...ys)-min(...ys))*1000+10, f = (x, y) => `${(x*1000-x0).toFixed(2)},${(y1-y*1000).toFixed(2)}`, st = 'fill="none" stroke="#f00" stroke-width="0.1"';
  const body = back === null ? g.tiles.map(k => { const n = g.sides(k); return n > 12 ? `<circle cx="${(k.x*1000-x0).toFixed(2)}" cy="${(y1-k.y*1000).toFixed(2)}" r="${(k.r*1000).toFixed(2)}" ${st}/>` : `<polygon points="${Array.from({ length: n }, (_, j) => { const b = g.rot+(k.rot || 0)+j/n*2*PI; return f(k.x+k.r*cos(b), k.y+k.r*sin(b)); }).join(' ')}" ${st}/>`; }).join('\n')
    : `<polygon points="${o.map(k => f(...k)).join(' ')}" ${st}/>\n`+holesOf(g, back).map(h => `<circle cx="${(h.x*1000-x0).toFixed(2)}" cy="${(y1-h.y*1000).toFixed(2)}" r="${(h.r*1000).toFixed(2)}" ${st}/>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">\n${body}\n</svg>`; }
const joyParams = [P('jx', 'Plate left/right (mm)', -5.5, 5.5, .1, 0, 'drive'), P('jy', 'Plate up/down (mm)', -5, 5, .1, 0, 'drive'), P('jw', 'Plate turn (°)', -.5, .5, .01, 0, 'drive'), P('play', 'Travel when playing', 0, 1, .05, 1, 'drive')];
const joy = (geo, ce, ca, extra) => ({ machine: 'Joystick plate', dof: 3, view: { close: { eye: ce, at: ca, fov: 40 } },
  how: 'Every mirror is on a rod that passes through a ball joint in the fixed front plate, like a joystick. The tails all sit in holes in one moving plate behind it. Three cranks slide and turn that plate: sliding tilts every mirror together, turning makes a swirl that grows toward the edge. The resting pattern is set by where the holes are drilled.',
  build: (m, p, t, c) => buildJoy(m, p, t, c, geo(p)), analyse: p => analyseJoy(p, geo(p)), bom: p => joyBOM(p, geo(p)), posts: p => geo(p).st.slice(0, 2).map(k => k[0]), ...extra });
const polyArea = o => abs(o.reduce((s, a, i) => { const b = o[(i+1)%o.length]; return s+a[0]*b[1]-b[0]*a[1]; }, 0)/2);

// ================= 3. cam mast =================
const CM = { r: 34, e: 15, L: 112, zp: .185, zs: .073, face: 24 }; CM.xo = 31.5;
const mastAngle = phi => rocker(CM.r, CM.xo+CM.e*cos(phi), 0, (CM.zp-CM.zs)*1000-CM.e*sin(phi), CM.L);
const mastGeo = p => { const pit = .066, n = p.n; return { n, pit, ys: row(n, pit), half: y => { const u = y/(n*pit/2); return p.wide*(.62+.38*cos(u*4.3+.5))*sqrt(max(.05, 1-.72*u*u)); }, mid: y => p.sway*sin(y*3.1+.6) }; };
function buildMast(m, p, t, ctx) {
  const v = ctx.view, E = v.explode, q = v.lod, g = mastGeo(p), O = lift[0], top = g.n*g.pit/2, step = p.waves*2*PI/g.n, sx = CM.xo*mm;
  const cam = part(K.cam, { e: CM.e, step: +(-p.waves*360/g.n).toFixed(4), pitch: g.pit*1000, q }), rod = part(K.flatRod, { e: CM.e, L: CM.L, q }), hub = part(K.slatHub, { r: CM.r, face: CM.face, q });
  m.tube([0, -top-.04, CM.zp], [0, top+.05, CM.zp], .01, 11, 14); m.tube([sx, -top-.045, CM.zs], [sx, top+.05, CM.zs], .004, 12, 8);
  for (const y of [-top-.034, top+.044]) { m.box([0, y, CM.zp/2+.004+O.f*E*0], [.016, .005, CM.zp/2+.012], 10); m.box([sx, y+.0, CM.zs], [.02, .0052, .016], 10); } m.box([.02, 0, .01+O.f*E], [.01, top+.06, .01], 11);
  const n = K.nema.c || (K.nema.c = Object.fromEntries(Object.entries(K.nema()).map(([k, a]) => [k, Float32Array.from(a)]))); for (const [k, mat] of [['body', 4], ['gear', 11], ['shaft', 12]]) m.inst(n[k], [sx, -top-.062, CM.zs-.02+.02], Z, X, Y, mat);
  g.ys.forEach((y, i) => {
    const f = p.m1*D+t*.55+i*step, th = mastAngle(f) || 0, [A, , C] = frame(th), c = [sx+CM.e*mm*cos(f), y, CM.zs+CM.e*mm*sin(f)];
    m.inst(cam, [sx, y+.0045-.0, CM.zs], [cos(f), 0, sin(f)], [-sin(f), 0, cos(f)], [0, -1, 0], 8);
    const pin = add([0, y, CM.zp], mul(A, CM.r*mm)), u = norm(sub(pin, c)); m.inst(rod, add(c, [0, 0, O.r*E]), u, cross([0, 1, 0], u).map(x => x), [0, 1, 0], 9);
    m.tube(add(pin, [0, -.012, O.r*E]), add(pin, [0, .007, O.r*E]), .002, 12, 6);
    m.inst(hub, [0, y-.0045-.0, CM.zp+O.c*E], A, Y, C, 9);
    if (!show(v, i%2 === 0)) return;
    const h = g.pit*p.fill/2, yc = y+.0225, hw = g.half(yc), n0 = m.n, F = (a, b, z) => { const yy = yc+(b-.5)*2*h, xl = g.mid(yy)-g.half(yy), s = xl+a*2*g.half(yy); return add([0, yy, CM.zp+O.m*E], add(mul(A, s), mul(C, (CM.face+z)*mm))); };
    m.grid(max(2, round(hw/.05)), 1, (a, b) => F(a, b, 3.2), 1, 0); wobble(m, n0, i, v.flaw); m.grid(2, 1, (a, b) => F(1-a, b, .2), 0, 0); m.grid(2, 1, (a, b) => F(a, 1, 3.2-3*b).map(x => x), 0, 0); m.grid(2, 1, (a, b) => F(a, 0, .2+3*b), 0, 0);
  });
}
function analyseMast(p) {
  const g = mastGeo(p); let lo = 9, hi = -9, bad = 0, wall = 9, press = 9, M = 0; const f = p.m1*D;
  for (const y of g.ys) M += 2*g.half(y+.0225)*g.pit*p.fill*.003*1190+.045;
  for (let i = 0; i < 360; i++) { const a = i*D, th = mastAngle(a); if (!(abs(th) < 9)) { bad++; continue; } lo = min(lo, th); hi = max(hi, th); const c = [CM.xo+CM.e*cos(a), -(CM.zp-CM.zs)*1000+CM.e*sin(a)], pn = [CM.r*cos(th), -CM.r*sin(th)], u = norm([pn[0]-c[0], pn[1]-c[1], 0]); press = min(press, abs(u[0]*sin(th)+u[1]*cos(th))); }
  for (const y of g.ys) { const L = abs(g.mid(y)-g.half(y)), R = g.mid(y)+g.half(y); for (const th of [lo, hi]) wall = min(wall, CM.zp+CM.face*mm*cos(th)-R*sin(th), CM.zp+CM.face*mm*cos(th)+L*sin(th)); }
  const T = M*9.81*.15*.0135*.5+g.n*1*CM.e*mm*.64*.5; // thrust-washer friction plus an assumed 1 N per rod
  return { ok: !bad && wall > .01 && press > .5 && T < 1.5, rows: [['Motors', '1'], ['Slat swing', `${(lo/D).toFixed(0)} to ${(hi/D).toFixed(0)}°`], ['Closest slat gets to the wall', `${(wall*1000).toFixed(0)} mm`], ['Weakest linkage angle', `${(asin(press)/D).toFixed(0)}° (90° is best)`], ['Weight on the mast', `${M.toFixed(1)} kg`], ['Torque (est.)', `${T.toFixed(2)} of 3 N·m`]], bad, gap: wall, torque: T };
}
const mastBOM = p => { const g = mastGeo(p), H = (g.n*g.pit+.12).toFixed(2); return { print: [[g.n, 'Cam', 'mast-cam', () => K.cam({ e: CM.e, step: +(-p.waves*360/g.n).toFixed(4), pitch: g.pit*1000, q: 4 })], [g.n, 'Push rod', 'mast-rod', () => K.flatRod({ e: CM.e, L: CM.L, q: 4 })], [g.n, 'Slat hub', 'slat-hub', () => K.slatHub({ r: CM.r, face: CM.face, q: 4 })]],
  buy: [[g.n, `Mirror slat ${(g.pit*p.fill*1000).toFixed(0)} mm tall, ${(2000*min(...g.ys.map(g.half))).toFixed(0)} to ${(2000*max(...g.ys.map(g.half))).toFixed(0)} mm long`, '3 mm acrylic mirror, laser cut, taped to the hub pad'], [1, `20 mm aluminium tube, ${H} m`, 'The fixed mast'], [1, `8 mm steel rod, ${H} m`, 'Camshaft'], [g.n, '20 x 32 x 1 mm nylon washer', 'Between hubs'], [2, 'KP08 pillow block', '8 mm bore, one at each end'], [g.n, 'M4 x 20 screw + locknut', 'Linkage pins'], [1, 'NEMA 17 with 27:1 planetary gearbox', '8 mm shaft, 3 N·m permissible'], [1, `2020 extrusion, ${H} m`, 'Wall rail'], [1, 'ESP32, 1 x TMC2209, 24 V 2 A supply', '']] }; };

// ================= the pieces =================
const aurora = p => { // a leaning ribbon: the crown rises left of centre, the hem falls right of it, and single strips run long like rays
  const n = p.n, pitch = .05, W = n*pitch/2, T = x => sqrt(max(0, 1-min(1, abs(x)/W)**2.4)), bump = (x, c, w) => exp(-(((x/W-c)/w)**2)), ray = x => { const k = round(x/pitch-.5*(n%2 ? 0 : 1)); return p.rays*(h01(k+5)**2.2)*T(x); };
  const hi = x => .24+T(x)*(.08+p.crown*(bump(x, -.42, .36)+p.fold*.28*bump(x, .42, .2))), lo = x => -.24-T(x)*(.07+p.trail*(bump(x, .32, .38)+p.fold*.34*bump(x, -.55, .2))), body = lo;
  return { xs: row(n, pitch), pitch, spine: [.16, -.16], hi, lo: x => lo(x)-ray(x), body, hiMax: .32+p.crown*1.1, loMin: -.31-p.trail*1.1-p.rays }; };
// Ten straight-cut strips; each [top, bottom] is a fraction of the full height, measured from the user's sketch
const REED = [[157, 752], [93, 830], [51, 904], [17, 865], [47, 901], [81, 940], [118, 909], [98, 879], [127, 845], [166, 800]].map(([a, b]) => [(478.5-a)/923, (478.5-b)/923]);
const reed = p => { const pitch = .05, N = REED.length, xs = row(N, pitch), at = x => REED[min(N-1, max(0, floor(x/pitch+N/2)))], ins = .014, up = [], dn = [];
  const hi = x => at(x)[0]*p.tall, lo = x => at(x)[1]*p.tall; xs.forEach(x => { up.push([x-pitch/2, hi(x)-ins], [x+pitch/2, hi(x)-ins]); dn.push([x-pitch/2, lo(x)+ins], [x+pitch/2, lo(x)+ins]); });
  const trim = q => { q[0][0] += .008; q.at(-1)[0] -= .008; return q; };
  return { xs, pitch, spine: [.460/1.53*p.tall, -.395/1.53*p.tall], sheet: { t: .0015, G: .75e9, name: '1.5 mm PETG mirror, silver one side and gold the other. Needs a sheet over 1.42 m long' }, hi, lo, board: [...trim(dn), ...trim(up).reverse()], hiMax: .5*p.tall, loMin: -.5*p.tall }; };
const eclipse = p => { const pitch = .05, R = p.r, n = 2*floor((sqrt(R*R-.245*.245)-.01)/pitch-.5)+2, h = x => sqrt(max(.04, R*R-x*x)); const cx = p.shift, r2 = p.inner*R; return { xs: row(n, pitch), pitch, spine: [.15, -.15], hi: h, lo: x => -h(x), hiMax: R, loMin: -R, back: 0, motorY: [-.1, .1], zone: x => { const d = r2*r2-(x-cx)**2; return d <= 0 ? null : [p.rise-sqrt(d), p.rise+sqrt(d)]; } }; };
const helia = joyGeo('helia', p => {
  const N = p.n, R = p.r, T = []; for (let i = 0; i < N; i++) { const k = (i+1.2)/(N+.7), a = i*PI*(3-sqrt(5)), r = R*k**.55; T.push({ x: r*cos(a), y: r*sin(a), r: .57*R*sqrt(1/N)*1.75*(.42+.75*k**.6), rot: a }); }
  for (let it = 0; it < 30; it++) for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) { const a = T[i], b = T[j], d = hypot(a.x-b.x, a.y-b.y)-.0055, s = a.r+b.r; if (s > d) { a.r *= d/s; b.r *= d/s; } }
  for (let it = 0; it < 4; it++) T.forEach((a, i) => { let f = a.r*1.35; T.forEach((b, j) => { if (j !== i) f = min(f, hypot(a.x-b.x, a.y-b.y)-b.r-.0055); }); a.r = max(a.r, f); }); // grow into leftover space
  const K2 = T.filter(k => k.r > .0145); for (const k of K2) { const r = hypot(k.x, k.y), a = atan2(k.y, k.x), s = JP.Lr*D*p.pattern*sin(r*9-a*2), c = JP.Lr*r*p.dish*.5; k.ox = (s+c)*cos(a); k.oy = (s+c)*sin(a); k.in = k.r; k.area = PI*k.r**2; }
  const Ro = max(...K2.map(k => hypot(k.x, k.y)))+.02, outline = Array.from({ length: 48 }, (_, i) => [Ro*cos(i/48*2*PI), Ro*sin(i/48*2*PI)]);
  return { tiles: K2, outline, areaM2: PI*Ro*Ro, mid: [0, 0], rot: 0, sides: k => 16, cranks: [90, 210, 330].map(a => [.42*cos(a*D), .42*sin(a*D)]), stand: [30, 100, 150, 220, 270, 340].map(a => [.62*cos(a*D), .62*sin(a*D)]) };
});
const enso = joyGeo('enso', p => { // an open brushstroke circle: dense hexagons where the brush lands, drying out along the sweep
  const s = p.size, ang = u => (238-p.sweep*u)*D, C = u => [p.r*(1+.05*sin(u*5))*cos(ang(u)), p.r*(.96+.05*u)*sin(ang(u))], hw = u => (.215*(1-u)**.62+.045)*(1-.72*exp(-(u+.012)*32)), T = [], pt = [];
  const M = 90; for (let i = 0; i <= M; i++) pt.push(C(i/M)); const R3 = sqrt(3);
  for (let j = -14; j <= 14; j++) for (let i = -22; i <= 22; i++) { const x = (i+(j&1)*.5)*s, y = j*s*R3/2; let d = 9, u = 0; pt.forEach((c, k) => { const e = hypot(c[0]-x, c[1]-y)-hw(k/M); if (e < d) { d = e; u = k/M; } }); if (d > -.012) continue; const n = h01(i*31+j*17+3), edge = min(1, -d/.12), f = max(0, 1-p.dissolve*(u*.55+.5*(1-edge)*n*(.35+u))); const r = (s-.0055)/R3*max(.3, f); if (r < .017) continue;
    const g1 = x*5.2+y*3.1, sx = JP.Lr*D*p.pattern*cos(g1), sy = JP.Lr*D*p.pattern*.8*sin(x*3.4-y*5.5); T.push({ x, y, r, ox: sx, oy: sy, in: r*R3/2, area: 2.6*r*r }); }
  const up = [], dn = []; for (let i = 0; i <= 36; i++) { const u = i/36, a = C(max(0, u-.01)), b = C(min(1, u+.01)), t = norm([b[0]-a[0], b[1]-a[1], 0]), c = C(u), w = hw(u)+.012; up.push([c[0]-t[1]*w, c[1]+t[0]*w]); dn.push([c[0]+t[1]*w, c[1]-t[0]*w]); }
  let o = [...dn, ...up.reverse()]; const hullish = []; for (const q of o) if (!hullish.length || hypot(q[0]-hullish.at(-1)[0], q[1]-hullish.at(-1)[1]) > .004) hullish.push(q);
  const out = hullish, K2 = T.filter(k => inside([k.x, k.y], out) && out.every((a, i) => sd2([k.x, k.y], a, out[(i+1)%out.length]) > .017)); const cx = K2.reduce((a, k) => [a[0]+k.x/K2.length, a[1]+k.y/K2.length], [0, 0]);
  return { tiles: K2, outline: out, areaM2: polyArea(out), mid: cx, rot: PI/6, sides: k => 6, cranks: [C(.12), C(.4), C(.68)], stand: [.06, .22, .33, .5, .6, .78].map((u, i) => mul([...C(u), 0], i%2 ? 1.08 : .92)) };
});
const exp = Math.exp;
export const MACHINES = [
  flat(aurora, 1.86, { id: 'aurora', reverse: 'Gold', name: 'Aurora', tag: '2 motors', blurb: 'A leaning ribbon of light, 37 mm deep on the wall. The crown rises on one side and the hem falls on the other, while a slow wave rolls through the strips.',
    params: [P('n', 'Strips', 20, 52, 1, 42), P('crown', 'Crown (m)', 0, .5, .01, .32), P('trail', 'Trailing hem (m)', 0, .7, .01, .46), P('fold', 'Folds', 0, 1.5, .01, .45), P('rays', 'Long rays (m)', 0, .3, .01, 0), P('fill', 'Strip fill', .7, .97, .01, .93), P('panel', 'Shadow panel', 0, 1, 1, 1), ...flatParams(4.5, 1.1, 1.65, .8)], size: p => ({ w: p.n*.05/2, h: .34+(p.crown+p.trail)/2 }) }),
  flat(reed, 2.0, { id: 'reed', reverse: 'Gold', name: 'Reed', tag: '2 motors', blurb: 'Ten tall strips with square-cut ends, stepped like organ pipes. Every strip starts and stops at its own height, so the outline stays crisp while the reflections flow across it.',
    params: [P('tall', 'Height (m)', 1.2, 1.8, .01, 1.53), P('fill', 'Strip fill', .7, .97, .01, .93), P('panel', 'Shadow panel', 0, 1, 1, 1), ...flatParams(4.5, .3, .55, .8)], size: p => ({ w: .25, h: p.tall/2 }), posts: () => [-.1, .1] }),
  flat(eclipse, 1.85, { id: 'eclipse', reverse: 'Gold', name: 'Eclipse', tag: '2 motors', blurb: 'A full moon cut into vertical strips, with an off-centre second disc in another finish. The two never quite line up as the strips roll, so the crescent keeps waxing and waning.',
    params: [P('r', 'Radius (m)', .6, 1.1, .01, .85), P('inner', 'Inner disc', .3, .95, .01, .72), P('shift', 'Inner offset (m)', -.4, .4, .01, .17), P('rise', 'Inner height (m)', -.3, .3, .01, .09), P('fill', 'Strip fill', .7, .97, .01, .94), P('panel', 'Shadow panel', 0, 1, 1, 1), ...flatParams(4.5, .8, 1.15, 1.15)], size: p => ({ w: p.r, h: p.r, round: true }) }),
  joy(helia, [-1.12, 1.98, 2.86], [-.5, 1.72, 3.2], { id: 'helia', name: 'Helia', tag: '3 motors', blurb: 'Round mirrors packed like the seeds of a sunflower, small at the heart and large at the rim, with a scalloped edge. Turning the hidden plate sends a swirl through the spiral.',
    params: [P('n', 'Mirrors', 50, 190, 1, 130), P('r', 'Radius (m)', .5, 1.05, .01, .78), P('pattern', 'Spiral ripple (°)', 0, 14, .1, 6.5), P('dish', 'Dish', -.6, .6, .01, .16), ...joyParams], size: p => ({ w: p.r*1.12, h: p.r*1.12, round: true }) }),
  joy(enso, [-1.12, 2.0, 2.86], [-.5, 1.74, 3.2], { id: 'enso', name: 'Enso', tag: '3 motors', blurb: 'An open circle, like one stroke of an ink brush. Hexagons are packed tight where the brush lands and shrink to scattered sparks as the stroke runs dry.',
    params: [P('size', 'Hex size (m)', .075, .14, .001, .088), P('r', 'Radius (m)', .45, .85, .01, .64), P('sweep', 'Sweep (°)', 200, 325, 1, 300), P('dissolve', 'Dissolve', 0, 1, .01, .8), P('pattern', 'Ripple (°)', 0, 14, .1, 6.5), ...joyParams], size: p => ({ w: p.r+.24, h: p.r+.24 }) }),
  { id: 'vertebra', name: 'Vertebra', tag: '1 motor', machine: 'Cam mast', dof: 1, blurb: 'A tall spine of horizontal mirrors. Each slat has its own length and offset, so the silhouette swells and pinches like a vase while a slow twist climbs through it.',
    how: 'All the slats turn on one fixed tube. Beside it a camshaft carries one eccentric per slat, each a few degrees on from the last, and a flat push rod joins cam to slat. It is a planar four-bar linkage repeated up the mast, so a single motor makes the wave climb.',
    params: [P('n', 'Slats', 14, 34, 1, 30), P('wide', 'Half width (m)', .2, .46, .005, .4), P('sway', 'Sway (m)', 0, .12, .005, .055), P('fill', 'Slat fill', .7, .98, .01, .93), P('m1', 'Motor (°)', 0, 360, 1, 0, 'drive'), P('waves', 'Waves up the mast', -4, 4, .05, 1.3, 'drive')],
    build: buildMast, analyse: analyseMast, bom: mastBOM, posts: () => [.02], size: p => ({ w: p.wide*1.02, h: p.n*.033+.01 }), view: { close: { eye: [-.55, 1.95, 2.78], at: [.0, 1.72, 3.18], fov: 40 } } },
];
export const download = { stl: f => stl(f()) };
