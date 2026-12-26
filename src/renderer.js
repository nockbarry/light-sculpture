import * as S from './shaders.js';
import { BVH } from './mesh.js';
const TILE = [1024, 768], CT = [48, 36], PH = 512, LTILE = [512, 384], LPH = 288, STILE = [96, 72]; // L*: smaller light map and fewer photons while moving

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) throw Error('WebGL2 is not available in this browser.');
    for (const e of ['EXT_color_buffer_float', 'EXT_float_blend', 'OES_texture_float_linear']) if (!gl.getExtension(e)) throw Error('This GPU/browser lacks ' + e);
    this.canvas = canvas; this.bvh = new BVH(); this.frame = 0; this.seed = 1;
    this.p = { view: this.prog(S.QUAD_VS, S.VIEW_FS), cache: this.prog(S.QUAD_VS, S.CACHE_FS), photon: this.prog(S.QUAD_VS, S.PHOTON_FS),
      splat: this.prog(S.SPLAT_VS, S.SPLAT_FS), fade: this.prog(S.QUAD_VS, S.FADE_FS), down: this.prog(S.QUAD_VS, S.DOWN_FS), tone: this.prog(S.QUAD_VS, S.TONE_FS),
      live: this.prog(S.QUAD_VS, S.LIVE_FS), temp: this.prog(S.QUAD_VS, S.TEMP_FS), atrous: this.prog(S.QUAD_VS, S.ATROUS_FS), comp: this.prog(S.QUAD_VS, S.COMP_FS), taa: this.prog(S.QUAD_VS, S.TAA_FS), blur: this.prog(S.QUAD_VS, S.BLUR_FS), mix: this.prog(S.QUAD_VS, S.MIX_FS), xfade: this.prog(S.QUAD_VS, S.XFADE_FS) };
    gl.bindVertexArray(gl.createVertexArray());
    this.nodes = this.tex(2048, 1, gl.NEAREST); this.tris = this.tex(2048, 1, gl.NEAREST);
    this.caustic = this.target([this.tex(TILE[0]*3, TILE[1]*2, gl.LINEAR)]);
    this.cache = [0, 1].map(() => this.target([this.tex(CT[0]*3, CT[1]*2, gl.LINEAR)]));
    this.photons = this.target([this.tex(PH, PH, gl.NEAREST), this.tex(PH, PH, gl.NEAREST)]);
    this.causticL = this.target([this.tex(LTILE[0]*3, LTILE[1]*2, gl.LINEAR, true)]); this.photonsL = this.target([this.tex(LPH, LPH, gl.NEAREST), this.tex(LPH, LPH, gl.NEAREST)]); this.cacheL = [0, 1].map(() => this.target([this.tex(CT[0]*3, CT[1]*2, gl.LINEAR)])); this.softL = this.target([this.tex(STILE[0]*3, STILE[1]*2, gl.LINEAR)]); this.mixL = this.target([this.tex(LTILE[0]*3, LTILE[1]*2, gl.LINEAR, true)]); this.wL = this.wS = this.nLive = 0;
    this.wCaustic = this.wView = 0; this.nStatic = this.nView = this.nCache = 0; this.scale = 1;
  }
  prog(vs, fs) { // start compiling; ready() collects the result, so the driver can work on all programs in parallel
    const gl = this.gl, p = gl.createProgram();
    const sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
    gl.linkProgram(p); return { p, sh, u: {} };
  }
  async ready() {
    const gl = this.gl, ext = gl.getExtension('KHR_parallel_shader_compile');
    for (const o of Object.values(this.p)) {
      while (ext && !gl.getProgramParameter(o.p, ext.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 30));
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw Error('shader: ' + gl.getProgramInfoLog(o.p) + o.sh.map(x => gl.getShaderInfoLog(x)).join('\n'));
      for (let i = 0; i < gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(o.p, i); o.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(o.p, a.name), a.type]; }
    }
  }
  tex(w, h, f, half) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, half ? gl.RGBA16F : gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, f);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return Object.assign(t, { w, h });
  }
  target(texs) {
    const gl = this.gl, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0+i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0+i)); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { fb, t: texs[0], texs, w: texs[0].w, h: texs[0].h };
  }
  free(t) { if (t) { t.texs.forEach(x => this.gl.deleteTexture(x)); this.gl.deleteFramebuffer(t.fb); } }
  resize(w, h) {
    if (this.canvas.width === w && this.canvas.height === h && this.view) return;
    this.canvas.width = w; this.canvas.height = h; const L = this.gl.LINEAR;
    this.free(this.view); this.view = this.target([this.tex(w, h, L)]);
    if (this.G) { [this.G, ...this.H, ...this.F, this.C, ...this.TA].forEach(t => this.free(t)); this.gl.deleteTexture(this.HP); this.G = null; }
    (this.bloom || []).forEach(b => this.free(b));
    this.bloom = [4, 8, 16, 32].map(k => this.target([this.tex(Math.max(1, w/k|0), Math.max(1, h/k|0), L)])); this.resetView();
  }
  resetView() { this.wView = 0; this.nView = 0; }
  use(p, target, vals, vp) {
    const gl = this.gl; gl.useProgram(p.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, ...(vp || (target ? [target.w, target.h] : [this.canvas.width, this.canvas.height]))); let unit = 0;
    for (const k in vals) {
      const u = p.u[k]; if (!u) continue; const v = vals[k], [l, t] = u;
      if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(l, unit++); }
      else if (t === gl.INT || t === gl.BOOL) gl.uniform1i(l, v); else if (t === gl.UNSIGNED_INT) gl.uniform1ui(l, v);
      else if (t === gl.FLOAT) v.length ? gl.uniform1fv(l, v) : gl.uniform1f(l, v);
      else if (t === gl.FLOAT_VEC2) gl.uniform2fv(l, v); else if (t === gl.FLOAT_VEC3) gl.uniform3fv(l, v); else gl.uniform4fv(l, v);
    }
  }
  quad() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  fade(target, k, vp) { // dst *= k
    const gl = this.gl; this.use(this.p.fade, target, {}, vp); gl.enable(gl.BLEND); gl.blendColor(k, k, k, k); gl.blendFunc(gl.ZERO, gl.CONSTANT_COLOR); this.quad(); gl.disable(gl.BLEND);
  }
  setGeometry(mesh, mats, rebuild) {
    const gl = this.gl, isM = m => mats[m].kind === 1 || mats[m].kind === 2; this.mats = mats; this.bvh.isMirror = isM;
    if (rebuild || this.bvh.n !== mesh.n) this.bvh.build(mesh); else this.bvh.refit(mesh);
    const up = (t, h, d) => { gl.bindTexture(gl.TEXTURE_2D, t); if (t.h !== h) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2048, h, 0, gl.RGBA, gl.FLOAT, d); t.h = h; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2048, h, gl.RGBA, gl.FLOAT, d); };
    up(this.nodes, this.bvh.nh, this.bvh.nodeTex); up(this.tris, this.bvh.th, this.bvh.triTex); this.dirty = true;
  }
  setScene(s) { this.scene = s; this.dirty = true; this.fresh = 12; } // fresh: for a few frames, let go of the old light quickly
  uniforms(live) {
    const s = this.scene, L = s.lights, f3 = k => new Float32Array(L.flatMap(l => l[k])), M = Array.from({ length: 16 }, (_, i) => this.mats[i] || { c: [0,0,0], kind: 0, r: 0 });
    return { uNodes: this.nodes, uTris: this.tris, uCaustic: (live ? this.mixL : this.caustic).t, uLD: 0, uCache: this.cache[0].t, uNNodes: this.bvh.nodes.length, uNMir: this.bvh.nMirror, uNLights: L.length,
      uSeed: this.seed++, uRoomMin: s.min, uRoomMax: s.max, uMat: new Float32Array(M.flatMap(m => [...m.c, m.kind])), uRough: new Float32Array(M.map(m => m.r || 0)),
      uRoomCol: new Float32Array([...s.wall, ...s.floor, ...s.ceil]), uGloss: s.gloss, uCausticScale: live ? 1 : 1/Math.max(this.wCaustic, 1e-6),
      uLp: f3('p'), uLu: f3('u'), uLv: f3('v'), uLn: f3('n'), uLa: f3('a'), uLb: f3('b'), uLc: f3('c'), uLk: f3('k') };
  }
  liveTargets() { // allocated on first use, at canvas size; a pass may use only part of them
    const { width: w, height: h } = this.canvas, g = this.gl, t = (f = g.NEAREST, half = true) => this.tex(w, h, f, half);
    this.G = this.target([t(), t(), t(g.NEAREST, false), t()]); this.H = [0, 1].map(() => this.target([t(), t()])); this.HP = t(g.NEAREST, false); this.F = [0, 1].map(() => this.target([t()]));
    this.C = this.target([t()]); this.TA = [0, 1].map(() => this.target([t(g.LINEAR)])); this.nLive = 0;
  }
  // Fast path while something moves: one light sample per pixel, history, then an edge-aware filter on the noisy part only.
  renderLive(cam, { scale, exposure, bloom, moving }) {
    const gl = this.gl, cw = this.canvas.width, ch = this.canvas.height; if (!this.G) this.liveTargets(); this.liveScale = scale; const n = this.nLive++, s = this.scene, G = this.G, fresh = this.fresh > 0; this.fresh--;
    this.dirty = false; this.wasLive = true;
    this.use(this.p.photon, this.photonsL, { ...this.uniforms(true), uPW: LPH }); this.quad();
    const kc = this.wL === 0 ? 0 : moving ? .5 : .9; this.fade(this.causticL, kc); this.wL = this.wL*kc+1;
    const ks = this.wS === 0 ? 0 : fresh ? .5 : .92; this.fade(this.softL, ks); this.wS = this.wS*ks+1;
    for (const [t, tile, size] of [[this.causticL, LTILE, 2.8], [this.softL, STILE, 3]]) {
      this.use(this.p.splat, t, { uPos: this.photonsL.texs[0], uPow: this.photonsL.texs[1], uSize: size, uTile: tile, uInvN: 1/(LPH*LPH), uRoom: s.max.map((x, i) => x-s.min[i]) });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, LPH*LPH); gl.disable(gl.BLEND);
    }
    this.use(this.p.mix, this.mixL, { uSharp: this.causticL.t, uSoft: this.softL.t, uKs: 1/this.wL, uKf: 1/this.wS, uN: 6 }); this.quad();
    this.nCache++; this.use(this.p.cache, this.cache[1], { ...this.uniforms(true), uAlpha: Math.max(2/(this.nCache+1), fresh ? .25 : .04) }); this.quad(); this.cache.reverse();
    let sm = this.cache[0].t; for (const k of [1, 2]) { this.use(this.p.blur, this.cacheL[1], { uT: sm, uStep: k }); this.quad(); this.cacheL.reverse(); sm = this.cacheL[0].t; }
    const w = Math.max(8, Math.round(cw*scale)), h = Math.max(8, Math.round(ch*scale)), vp = [w, h], hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f*(i%b); i = i/b|0; } return r; }, k = n%8+1, jit = [hal(k, 2)-.5, hal(k, 3)-.5];
    const C = { uEye: cam.eye, uR: cam.r, uU: cam.u, uF: cam.f, uRes: vp, uJit: jit }, p = n ? this.prev : { eye: cam.eye, r: cam.r, u: cam.u, f: cam.f, res: vp }, B = { ...C, uPEye: p.eye, uPR: p.r, uPU: p.u, uPF: p.f, uPRes: p.res };
    this.use(this.p.live, G, { ...this.uniforms(true), uCache: sm, ...C, uSeed: 7, uLD: n%4096+1 }, vp); this.quad();
    const [E, A, P, L] = G.texs; if (!n) this.clear(this.H[0]);
    this.use(this.p.temp, this.H[1], { ...B, uE: E, uP: P, uA: A, uHE: this.H[0].texs[0], uHM: this.H[0].texs[1], uHP: this.HP, uMin: fresh ? .25 : .04 }, vp); this.quad(); this.H.reverse();
    const pix = 2*Math.hypot(...cam.u)/h; let src = this.H[0].texs[0];
    for (const st of [1, 2, 4, 8]) { this.use(this.p.atrous, this.F[1], { uE: src, uP: P, uA: A, uM: this.H[0].texs[1], uRes: vp, uStep: st, uPix: pix }, vp); this.quad(); this.F.reverse(); src = this.F[0].t; }
    this.use(this.p.comp, this.C, { uE: src, uA: A, uL: L }, vp); this.quad();
    this.use(this.p.taa, this.TA[1], { ...B, uC: this.C.t, uA: A, uH: this.TA[0].t, uHSize: [cw, ch], uKeep: n ? .86 : 0 }, vp); this.quad(); this.TA.reverse();
    // this frame's positions become the history's
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, this.HP, 0); G.texs[2] = this.HP; this.HP = P;
    this.prev = { eye: [...cam.eye], r: cam.r, u: cam.u, f: cam.f, res: vp }; this.liveUV = [w/cw, h/ch];
    this.finish(this.TA[0].t, this.liveUV, 1, exposure, bloom);
  }
  clear(t) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
  finish(tex, uv, k, exposure, bloom) { // glare + tone map
    let src = tex, sc = k, suv = uv; for (const b of this.bloom) { this.use(this.p.down, b, { uT: src, uUV: suv, uScale: sc, uOut: [b.w, b.h] }); this.quad(); src = b.t; sc = 1; suv = [1, 1]; }
    const B = this.bloom.map(b => b.t); this.use(this.p.tone, null, { uT: tex, uB0: B[0], uB1: B[1], uB2: B[2], uB3: B[3], uOut: [this.canvas.width, this.canvas.height], uUV: uv, uScale: k, uExp: exposure, uBloom: bloom }); this.quad();
  }
  // cam: {eye,r,u,f,lens,focus}. live = favour frame rate, scene may be moving
  render(cam, { live = false, scale = 1, exposure = 1, bloom = .06, moving = false, legacy = false } = {}) {
    const gl = this.gl; if (live && !legacy) return this.renderLive(cam, { scale, exposure, bloom, moving });
    if (scale !== this.scale) { this.scale = scale; this.resetView(); }
    if (this.dirty) { this.dirty = false; this.nStatic = 0; this.nCache = Math.min(this.nCache, 6); if (moving) this.wasMoving = true; else { this.wCaustic = 0; this.resetView(); } }
    else { if (this.wasMoving) { this.wasMoving = false; this.wCaustic = 0; this.nCache = 6; this.resetView(); } this.nStatic++; }
    let seeded = false; if (this.wasLive) { // start the finished render from the last moving frame instead of from noise
      this.wasLive = false; this.nLive = 0; this.wL = this.wS = 0; this.wCaustic = 0; this.nStatic = 0; this.nCache = 12; seeded = true; }
    // weights grow over time, so early coarse estimates are forgotten
    const grow = n => 1 - 1.5/(n+2.5);
    // 1. photons
    this.use(this.p.photon, this.photons, { ...this.uniforms(), uPW: PH }); this.quad();
    const kc = this.wCaustic === 0 ? 0 : moving ? .7 : grow(this.nStatic), n = this.nStatic;
    this.fade(this.caustic, kc); this.wCaustic = this.wCaustic*kc+1;
    const s = this.scene, size = moving ? 6 : Math.max(1, 7*Math.pow(n+1, -.38));
    this.use(this.p.splat, this.caustic, { uPos: this.photons.texs[0], uPow: this.photons.texs[1], uSize: size, uTile: TILE, uInvN: 1/(PH*PH), uRoom: s.max.map((x, i) => x-s.min[i]) });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, PH*PH); gl.disable(gl.BLEND);
    // 2. indirect light cache
    this.nCache++;
    this.use(this.p.cache, this.cache[1], { ...this.uniforms(), uAlpha: Math.max(2/(this.nCache+1), moving ? .12 : .015) }); this.quad(); this.cache.reverse();
    // 3. camera
    const w = Math.max(8, Math.round(this.canvas.width*scale)), h = Math.max(8, Math.round(this.canvas.height*scale)), vp = [w, h];
    if (seeded) this.hold = true; // the last live image stays up until the finished render is clean
    const kv = this.wView === 0 ? 0 : moving ? .45 : grow(this.nView); this.fade(this.view, kv, vp); this.wView = this.wView*kv+1; this.nView++;
    this.use(this.p.view, this.view, { ...this.uniforms(), uEye: cam.eye, uR: cam.r, uU: cam.u, uF: cam.f, uRes: vp, uGather: !live, uLens: cam.lens || 0, uFocus: cam.focus || 1 }, vp);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); this.quad(); gl.disable(gl.BLEND);
    const x = Math.min(1, Math.max(0, (this.nView-50)/200)), k = x*x*(3-2*x); if (k === 1 || !this.G || scale !== 1) this.hold = false;
    if (this.hold) { this.use(this.p.xfade, this.TA[1], { uA: this.TA[0].t, uB: this.view.t, uOut: vp, uUV: this.liveUV, uScale: 1/this.wView, uK: k }); this.quad(); return this.finish(this.TA[1].t, [1, 1], 1, exposure, bloom); }
    this.finish(this.view.t, [w/this.canvas.width, h/this.canvas.height], 1/this.wView, exposure, bloom);
  }
  probe() { // raw buffer values, for debugging
    const gl = this.gl, o = { lost: gl.isContextLost(), err: gl.getError() };
    for (const [k, t] of [['view', this.view], ['caustic', this.caustic], ['cache', this.cache[0]], ['pos', this.photons]]) {
      const b = new Float32Array(64*64*4); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(t.w/2-32|0, t.h/2-32|0, 64, 64, gl.RGBA, gl.FLOAT, b);
      let nan = 0, sum = 0, mx = 0; for (const x of b) if (x !== x || Math.abs(x) > 1e30) nan++; else { sum += x; mx = Math.max(mx, x); } o[k] = { nan, mean: +(sum/b.length).toFixed(4), max: +mx.toFixed(3) };
    }
    return JSON.stringify(o);
  }
  sync() { const b = new Uint8Array(4); this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.gl.readPixels(0, 0, 1, 1, this.gl.RGBA, this.gl.UNSIGNED_BYTE, b); }
}
