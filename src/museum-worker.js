// Animates pieces away from the main thread: rebuilds the mesh for time t and refits its ray-tracing tree.
import { Mesh } from './mesh.js'; import { BVH } from './mesh.js'; import { pieces } from './museum.js';
export class Animator {
  constructor() { this.list = pieces().list; this.b = []; }
  run(i, t) {
    const p = this.list[i], m = new Mesh(); p.build(m, t); let b = this.b[i]; const mirror = k => { const q = p.mats[k]; return q && (q.kind === 1 || q.kind === 2); };
    const fresh = () => { b = this.b[i] = new BVH(); b.isMirror = mirror; b.along = p.along; b.build(m); b.best = b.cost(); };
    if (!b || b.n !== m.n) fresh(); else { b.refit(m); if (b.cost() > b.best*1.2) fresh(); } // parts that drift apart need regrouping
    const nodes = b.nodeTex.slice(0, b.nodes.length*8), N = nodes; return { i, t, nodes, tris: b.triTex.slice(0, m.n*24), nn: b.nodes.length, n: m.n, nm: b.nMirror, box: [N[0], N[1], N[2], N[4], N[5], N[6]] };
  }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const A = new Animator(); onmessage = e => { const r = A.run(e.data.i, e.data.t); postMessage(r, [r.nodes.buffer, r.tris.buffer]); }; postMessage({ ready: true }); }
