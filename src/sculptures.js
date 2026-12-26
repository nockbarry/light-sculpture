// Each piece: build(mesh, params, t). Local space: x right, y up, z out of the wall; metres; origin = centre of piece on the wall.
// Material slots: 0 mirror backs, 1 mirror (main finish), 2 mirror (accent), 3 backing panel, 4 dark steel
import { V } from './mesh.js';
const { add, sub, mul, cross, norm } = V, { sin, cos, PI, exp, sqrt, hypot, atan2, max, min, abs } = Math;
const P = (key, label, min, max, step, value) => ({ key, label, min, max, step, value });
const smooth = (a, b, x) => { x = min(1, max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
const panel = (m, w, h, z = .012) => m.box([0, 0, z/2+.001], [w/2, h/2, z/2], 3);
const frameOf = n => { const u = norm(cross([0, 1, 0], n)); return [u, cross(n, u)]; }; // right, up for a facing direction

// flat n-gon mirror facing n, with optional concave curvature (radius of curvature Rc) and a dark bezel behind
function facet(m, c, n, r, sides, rot, mat, { Rc = 0, bezel = 0, stem = 0 } = {}) {
  const [u, v] = frameOf(n), pt = (rad, i, z = 0) => { const a = rot+i/sides*2*PI; return add(c, add(add(mul(u, rad*cos(a)), mul(v, rad*sin(a))), mul(n, z))); };
  const nr = p => Rc ? norm(add(n, mul(sub(c, p), 1/Rc))) : n;
  for (let i = 0; i < sides; i++) { const a = pt(r, i), b = pt(r, i+1); m.tri(c, a, b, n, nr(a), nr(b), mat, 0); }
  if (bezel) m.flat(Array.from({ length: sides }, (_, i) => pt(r+bezel, i, -.006)), 0);
  if (stem) m.tube([c[0], c[1], .012], add(c, mul(n, -.008)), stem, 4, 5);
}

export const SCULPTURES = [
  {
    id: 'undertow', name: 'Undertow', tag: 'Torsion', blurb: 'Vertical strips held by a motor at each end. The two ends turn out of phase, so every strip twists into a helix and a wave rolls through the wall.',
    params: [P('w', 'Width (m)', 1, 3.2, .05, 2.2), P('h', 'Height (m)', .8, 2.4, .05, 1.5), P('n', 'Strips', 12, 72, 1, 44), P('amp', 'Swing (°)', 0, 90, 1, 38), P('twist', 'Twist (°)', 0, 180, 1, 62), P('waves', 'Waves across', .2, 4, .05, 1.15), P('fill', 'Strip fill', .5, 1, .01, .93)],
    build(m, p, t) {
      const pitch = p.w/p.n, hw = pitch*p.fill/2, z0 = hw+.035; panel(m, p.w+.05, p.h+.05);
      for (const s of [-1, 1]) m.box([0, s*(p.h/2+.012), z0/2+.012], [p.w/2+.025, .012, z0/2+.012], 4);
      for (let i = 0; i < p.n; i++) {
        const f = (i+.5)/p.n, x = (f-.5)*p.w, ph = f*p.waves*2*PI;
        const mid = p.amp*sin(ph-t*.6), tw = p.twist*cos(ph*.73+t*.43+.6);
        m.grid(1, 28, (u, v) => { const a = (mid+tw*(v-.5))*PI/180, s = (u-.5)*2*hw; return [x+s*cos(a), (v-.5)*p.h, z0-s*sin(a)]; }, 1, 0);
      }
    },
  },
  {
    id: 'array', name: 'First Light', tag: 'Pan / tilt', blurb: 'A JWST style honeycomb. Every hexagon has its own pan, tilt and a slight concave curve, so each one throws its own focused spot. Together they can converge, ripple or draw a figure across the room.',
    params: [P('size', 'Hex size (m)', .1, .36, .005, .2), P('rings', 'Rings', 2, 6, 1, 4), P('gap', 'Gap (mm)', 1, 20, 1, 5), P('focus', 'Converge', 0, 1, .01, .22), P('ripple', 'Ripple (°)', 0, 20, .5, 8), P('curve', 'Facet focus', 0, 1, .01, .55), P('dish', 'Dish depth (m)', 0, .4, .01, .16)],
    build(m, p, t, ctx) {
      const s = p.size, R = p.rings, rad = (s-p.gap/1000)/sqrt(3), ext = s*(R+.5), L = ctx.light, T = [ctx.target[0], ctx.target[1], ctx.target[2]];
      for (let q = -R; q <= R; q++) for (let r = max(-R, -q-R); r <= min(R, -q+R); r++) {
        if (!q && !r) continue; // open centre, like the telescope
        const x = s*(q+r/2), y = s*r*sqrt(3)/2, d = hypot(x, y)/ext, c = [x, y, .07+p.dish*d*d+.012*sin(d*7-t*1.1)];
        // aim halfway between the lamp and this facet's target
        const aim = norm(add(norm(sub(L, c)), norm(sub(T, c)))), rest = norm([-x*p.dish*.8/ext/ext*2, -y*p.dish*.8/ext/ext*2, 1]);
        const a = atan2(y, x), k = p.ripple*PI/180*sin(d*6.5-t*1.1+a*2);
        let n = norm(add(mul(rest, 1-p.focus), mul(aim, p.focus))); n = norm(add(n, [k*cos(a), k*sin(a), 0]));
        facet(m, c, n, rad, 6, PI/6, 1, { Rc: p.curve ? 4.5/p.curve : 0, bezel: .003, stem: .012 });
      }
      facet(m, [0, 0, .05], [0, 0, 1], rad*.62, 6, PI/6, 4);
    },
  },
  {
    id: 'swell', name: 'Swell', tag: 'Bending', blurb: 'Horizontal spring steel ribbons pinned at both edges. Pushing the ends together makes each one buckle off the wall. The bulge travels, and the curved metal gathers light into bright running lines.',
    params: [P('w', 'Width (m)', 1, 3.2, .05, 2.2), P('h', 'Height (m)', .8, 2.4, .05, 1.5), P('n', 'Ribbons', 8, 60, 1, 30), P('amp', 'Bulge (m)', 0, .4, .005, .17), P('width', 'Bulge width', .08, .5, .01, .2), P('drift', 'Drift', 0, .4, .01, .2), P('fill', 'Ribbon fill', .5, 1, .01, .9)],
    build(m, p, t) {
      const ph = p.h/p.n; panel(m, p.w+.05, p.h+.05);
      for (const s of [-1, 1]) m.box([s*(p.w/2+.012), 0, .03], [.012, p.h/2+.025, .03], 4);
      for (let i = 0; i < p.n; i++) {
        const f = (i+.5)/p.n, y = (f-.5)*p.h, c1 = .5+p.drift*sin(f*4.4+t*.5), c2 = .5-p.drift*1.35*sin(f*3.1-t*.37+1);
        const a1 = p.amp*(.35+.65*sin(f*PI)), a2 = p.amp*.55*(.5+.5*sin(f*7.5+t*.6)), w = p.width;
        const z = u => { const e = sin(PI*min(1, max(0, u))); return .035+e*e*(a1*exp(-((u-c1)**2)/(2*w*w*.3))+a2*exp(-((u-c2)**2)/(2*w*w*.14))); };
        m.grid(72, 1, (u, v) => [(u-.5)*p.w, y+(v-.5)*ph*p.fill, z(u)], 1, 0);
      }
    },
  },
  {
    id: 'shoal', name: 'Shoal', tag: 'Pan / tilt', blurb: 'Hundreds of small round mirrors on stalks that turn like a school of fish. They follow a slow flow field, scattering the lamp into a drifting cloud of light coins.',
    params: [P('w', 'Width (m)', 1, 3.2, .05, 2.2), P('h', 'Height (m)', .8, 2.4, .05, 1.45), P('d', 'Disc (mm)', 45, 160, 1, 82), P('gap', 'Gap (mm)', 0, 40, 1, 5), P('amp', 'Tilt (°)', 0, 50, 1, 22), P('scale', 'Flow scale', .4, 4, .05, 1.3), P('depth', 'Relief (m)', 0, .25, .005, .09)],
    build(m, p, t) {
      const pit = (p.d+p.gap)/1000, r = p.d/2000, nx = max(1, Math.floor(p.w/pit)), ny = max(1, Math.floor(p.h/(pit*.866))), k = p.scale; panel(m, p.w+.08, p.h+.08);
      const H = (x, y) => sin(x*2.1*k+t*.5+1.3*sin(y*1.7*k-t*.3))+.7*sin((y*2.6-x*1.1)*k-t*.42+1.1*sin(x*1.9*k+t*.21));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx-(j&1); i++) {
        const x = (i-(nx-1)/2+(j&1)*.5)*pit, y = (j-(ny-1)/2)*pit*.866, e = .02, a = p.amp*PI/180/(k*2.2);
        const gx = (H(x+e, y)-H(x-e, y))/(2*e)*a, gy = (H(x, y+e)-H(x, y-e))/(2*e)*a;
        facet(m, [x, y, .06+p.depth*(.5+H(x, y)/3.4)], norm([-gx, -gy, 1]), r, 14, 0, 1);
      }
    },
  },
  {
    id: 'corona', name: 'Corona', tag: 'Pan + torsion', blurb: 'Two counter rotating rings of tapered blades around an open centre. Blades feather like a turbine and twist from root to tip, throwing a burst of rays around the room.',
    params: [P('r', 'Radius (m)', .5, 1.3, .01, .86), P('hole', 'Open centre', .1, .5, .01, .2), P('n', 'Blades', 16, 96, 1, 54), P('amp', 'Feather (°)', 0, 80, 1, 24), P('twist', 'Twist (°)', 0, 150, 1, 26), P('lobes', 'Lobes', 0, 8, 1, 3), P('split', 'Ring split', .35, .8, .01, .56)],
    build(m, p, t) {
      const ring = (r0, r1, n, z0, dir, mat, cone) => {
        for (let i = 0; i < n; i++) {
          const a = (i+.5)/n*2*PI, er = [cos(a), sin(a), 0], et = [-sin(a), cos(a), 0], g = 2*PI/n*.47;
          const mid = p.amp*sin(p.lobes*a*dir-t*.7*dir+.4), tw = p.twist*cos(p.lobes*a-t*.4);
          m.grid(1, 22, (u, v) => { const r = r0+(r1-r0)*v, th = (mid+tw*(v-.5)*dir)*PI/180, s = -(u-.5)*2*g*r;
            return add(add(mul(er, r), mul(et, s*cos(th))), [0, 0, z0+cone*v+s*sin(th)*dir]); }, mat, 0);
          m.tube(add(mul(er, r0-.012), [0, 0, z0]), add(mul(er, r0+.004), [0, 0, z0]), .004, 4, 4);
        }
      };
      const r0 = p.r*p.hole, rs = p.r*p.split; ring(r0, rs-.012, Math.round(p.n*.62), .13, -1, 2, -.03); ring(rs+.008, p.r, p.n, .09, 1, 1, .03);
      for (const [r, z] of [[r0-.014, .13], [rs-.002, .1]]) for (let i = 0; i < 48; i++) { const q = j => [r*cos(j/48*2*PI), r*sin(j/48*2*PI), z]; m.tube(q(i), q(i+1), .006, 4, 5); }
    },
  },
];
export const FINISHES = {
  Silver: { c: [.95, .955, .95], kind: 1 }, Gold: { c: [.98, .74, .36], kind: 1 }, Copper: { c: [.95, .6, .46], kind: 1 },
  'Black glass': { c: [.17, .18, .2], kind: 1 }, Dichroic: { c: [.9, .9, .9], kind: 2 },
};
