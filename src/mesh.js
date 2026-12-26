// Triangle soup builder + BVH (build once per topology, refit while animating).
export const V = {
  add: (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]], sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]],
  mul: (a, s) => [a[0]*s, a[1]*s, a[2]*s], dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0]/l, a[1]/l, a[2]/l]; },
};
const { add, sub, mul, cross, norm } = V;

export class Mesh {
  constructor() { this.d = new Float32Array(18*4096); this.mat = []; this.n = 0; }
  room(k) { const need = (this.n+k)*18; if (need > this.d.length) { const d = new Float32Array(Math.max(need, this.d.length*2)); d.set(this.d); this.d = d; } }
  // front/back are material slots (0-15); front is the counter-clockwise side
  tri(a, b, c, na, nb, nc, front, back = front) {
    this.room(1); const d = this.d; let o = this.n*18;
    for (const p of [a, b, c, na, nb, nc]) { d[o++] = p[0]; d[o++] = p[1]; d[o++] = p[2]; }
    this.mat.push(front + 16 * back); this.n++;
  }
  // place a prebuilt part (Float32Array, 18 per triangle, millimetres) with axes X,Y,Z at O (metres)
  inst(part, O, X, Y, Z, m) {
    const k = part.length/18; this.room(k); const d = this.d; let o = this.n*18;
    for (let i = 0; i < part.length; i += 3) {
      const x = part[i], y = part[i+1], z = part[i+2], pos = i%18 < 9, s = pos ? .001 : 1;
      d[o++] = (X[0]*x+Y[0]*y+Z[0]*z)*s+(pos ? O[0] : 0); d[o++] = (X[1]*x+Y[1]*y+Z[1]*z)*s+(pos ? O[1] : 0); d[o++] = (X[2]*x+Y[2]*y+Z[2]*z)*s+(pos ? O[2] : 0);
    }
    for (let i = 0; i < k; i++) this.mat.push(m*17); this.n += k;
  }
  flat(pts, front, back) { // convex planar polygon
    const n = norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])));
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i+1], n, n, n, front, back);
  }
  // smooth parametric sheet f(u,v)->[x,y,z]; front normal is dU x dV
  grid(nu, nv, f, front, back) {
    const P = [], N = [], e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i/nu, v = j/nv; P.push(f(u, v));
      N.push(norm(cross(sub(f(u+e, v), f(u-e, v)), sub(f(u, v+e), f(u, v-e)))));
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j*w+i, b = a+1, c = a+w, d = c+1;
      this.tri(P[a], P[b], P[d], N[a], N[b], N[d], front, back);
      this.tri(P[a], P[d], P[c], N[a], N[d], N[c], front, back);
    }
  }
  box(c, h, m) {
    const p = (x, y, z) => [c[0]+x*h[0], c[1]+y*h[1], c[2]+z*h[2]];
    this.flat([p(-1,-1,1), p(1,-1,1), p(1,1,1), p(-1,1,1)], m); this.flat([p(1,-1,-1), p(-1,-1,-1), p(-1,1,-1), p(1,1,-1)], m);
    this.flat([p(1,-1,1), p(1,-1,-1), p(1,1,-1), p(1,1,1)], m); this.flat([p(-1,-1,-1), p(-1,-1,1), p(-1,1,1), p(-1,1,-1)], m);
    this.flat([p(-1,1,1), p(1,1,1), p(1,1,-1), p(-1,1,-1)], m); this.flat([p(-1,-1,-1), p(1,-1,-1), p(1,-1,1), p(-1,-1,1)], m);
  }
  tube(a, b, r, m, seg = 14) { // capped cylinder
    const ax = norm(sub(b, a)), u = norm(cross(ax, Math.abs(ax[1]) > .9 ? [1,0,0] : [0,1,0])), v = cross(ax, u);
    const dir = i => { const t = i/seg*Math.PI*2; return add(mul(u, Math.cos(t)), mul(v, Math.sin(t))); };
    for (let i = 0; i < seg; i++) {
      const p = dir(i), q = dir(i+1), A = add(a, mul(p, r)), B = add(a, mul(q, r)), C = add(b, mul(q, r)), D = add(b, mul(p, r));
      this.tri(A, B, C, p, q, q, m); this.tri(A, C, D, p, q, p, m);
      const na = mul(ax, -1); this.tri(a, B, A, na, na, na, m); this.tri(b, D, C, ax, ax, ax, m);
    }
  }
  loft(rings, m, seg = 16) { // stacked ellipses [cx,cy,cz,rx,rz]
    const L = rings.length - 1;
    const f = (u, v) => { const s = Math.min(Math.max(v, 0), 1)*L, i = Math.min(Math.floor(s), L-1), t = s-i, k = t*t*(3-2*t), a = rings[i], b = rings[i+1];
      const r = a.map((x, j) => x+(b[j]-x)*(j === 1 ? t : k)), th = -u*Math.PI*2; return [r[0]+r[3]*Math.cos(th), r[1], r[2]+r[4]*Math.sin(th)]; };
    this.grid(seg, L*2, f, m);
  }
}

export class BVH {
  build(mesh) {
    const n = mesh.n, d = mesh.d, cen = new Float32Array(n*3), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) { order[i] = i; for (let k = 0; k < 3; k++) cen[i*3+k] = (d[i*18+k]+d[i*18+3+k]+d[i*18+6+k])/3; }
    const nodes = [], tb = new Float32Array(n*6), NB = 12, half = (b, o) => { const x = b[o+3]-b[o], y = b[o+4]-b[o+1], z = b[o+5]-b[o+2]; return x < 0 ? 0 : x*y*W[2]+y*z*W[0]+z*x*W[1]; }, W = this.along || [1, 1, 1]; // along: how often rays run in each direction
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const p = d[i*18+k], q = d[i*18+3+k], r = d[i*18+6+k]; tb[i*6+k] = Math.min(p, q, r); tb[i*6+3+k] = Math.max(p, q, r); }
    const clear = b => { for (let i = 0; i < b.length; i += 6) { b[i] = b[i+1] = b[i+2] = 1e9; b[i+3] = b[i+4] = b[i+5] = -1e9; } }, grow = (b, o, c, p) => { for (let k = 0; k < 3; k++) { if (c[p+k] < b[o+k]) b[o+k] = c[p+k]; if (c[p+3+k] > b[o+3+k]) b[o+3+k] = c[p+3+k]; } };
    const bins = new Float32Array(NB*6), cnt = new Int32Array(NB), R = new Float32Array(NB*6), acc = new Float32Array(6);
    const rec = (lo, hi) => { // binned surface-area split
      const id = nodes.length, node = { esc: 0, first: lo, cnt: 0 }; nodes.push(node);
      if (hi-lo <= 4) node.cnt = hi-lo;
      else {
        const mn = [1e9,1e9,1e9], mx = [-1e9,-1e9,-1e9];
        for (let i = lo; i < hi; i++) for (let k = 0; k < 3; k++) { const c = cen[order[i]*3+k]; if (c < mn[k]) mn[k] = c; if (c > mx[k]) mx[k] = c; }
        let best = 1e30, ax = -1, cut = 0;
        for (let k = 0; k < 3; k++) { const w = mx[k]-mn[k]; if (w < 1e-7) continue; const s = NB*.9999/w; clear(bins); cnt.fill(0);
          for (let i = lo; i < hi; i++) { const t = order[i], b = (cen[t*3+k]-mn[k])*s | 0; cnt[b]++; grow(bins, b*6, tb, t*6); }
          clear(acc); for (let b = NB-1; b > 0; b--) { grow(acc, 0, bins, b*6); R.set(acc, b*6); }
          clear(acc); let nl = 0; for (let b = 0; b < NB-1; b++) { grow(acc, 0, bins, b*6); nl += cnt[b]; if (!nl || nl === hi-lo) continue; const c = nl*half(acc, 0)+(hi-lo-nl)*half(R, (b+1)*6); if (c < best) { best = c; ax = k; cut = b; } } }
        let mid = (lo+hi) >> 1;
        if (ax >= 0) { const s = NB*.9999/(mx[ax]-mn[ax]); let i = lo, j = hi-1; while (i <= j) { if (((cen[order[i]*3+ax]-mn[ax])*s | 0) <= cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } } if (i > lo && i < hi) mid = i; }
        rec(lo, mid); rec(mid, hi);
      }
      node.esc = nodes.length; return id;
    };
    rec(0, n);
    this.order = order; this.nodes = nodes; this.n = n;
    this.nh = Math.ceil(nodes.length*2/2048); this.th = Math.ceil(n*6/2048);
    this.nodeTex = new Float32Array(this.nh*2048*4); this.triTex = new Float32Array(this.th*2048*4);
    this.refit(mesh);
  }
  cost() { const N = this.nodeTex; let c = 0; for (let i = 0, e = this.nodes.length*8; i < e; i += 8) { const x = N[i+4]-N[i], y = N[i+5]-N[i+1], z = N[i+6]-N[i+2]; c += x*y+y*z+z*x; } return c; } // how much box a ray has to wade through
  refit(mesh, isMirror = this.isMirror) {
    this.isMirror = isMirror;
    const { order, nodes, triTex: T, nodeTex: N } = this, d = mesh.d, mat = mesh.mat; let nm = 0;
    for (let i = 0; i < this.n; i++) {
      const g = order[i]; let s = g*18, o = i*24;
      for (let v = 0; v < 6; v++, s += 3, o += 4) { T[o] = d[s]; T[o+1] = d[s+1]; T[o+2] = d[s+2]; }
      T[i*24+3] = mat[g];
      if (isMirror(mat[g] & 15)) T[(nm++)*24+7] = i; // compact list of mirror triangles, for photon aiming
    }
    this.nMirror = nm;
    for (let i = nodes.length-1; i >= 0; i--) { // no allocation here: this runs every moving frame
      const nd = nodes[i], o = i*8; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      if (nd.cnt) {
        for (let t = nd.first*24, e = t+nd.cnt*24; t < e; t += 24) for (let q = t; q < t+12; q += 4) { const x = T[q], y = T[q+1], z = T[q+2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
        x0 -= 1e-5; y0 -= 1e-5; z0 -= 1e-5; x1 += 1e-5; y1 += 1e-5; z1 += 1e-5;
      } else { const a = o+8, b = nodes[i+1].esc*8; x0 = Math.min(N[a], N[b]); y0 = Math.min(N[a+1], N[b+1]); z0 = Math.min(N[a+2], N[b+2]); x1 = Math.max(N[a+4], N[b+4]); y1 = Math.max(N[a+5], N[b+5]); z1 = Math.max(N[a+6], N[b+6]); }
      N[o] = x0; N[o+1] = y0; N[o+2] = z0; N[o+3] = nd.esc; N[o+4] = x1; N[o+5] = y1; N[o+6] = z1; N[o+7] = nd.cnt ? nd.first*8+nd.cnt : -1;
    }
  }
}
