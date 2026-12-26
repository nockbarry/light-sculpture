import { Renderer } from './renderer.js';
import { Mesh, V } from './mesh.js';
import { SCULPTURES as STUDIES, FINISHES } from './sculptures.js';
import { CONCEPTS } from './concepts.js';
import { MACHINES } from './machines.js';
import { stl } from './parts.js';
import { SCENES, WORKSHOP, BENCH_Z, ROOM, CENTER, furnish } from './world.js';
const SCULPTURES = [...STUDIES, ...CONCEPTS, ...MACHINES];
const $ = s => document.querySelector(s), { add, sub, mul, cross, norm } = V;
const CAMS = {
  Front: { eye: [0, 1.62, 4.5], at: [0, 1.62, 0], fov: 31 }, Angle: { eye: [2.5, 1.6, 3.5], at: [.05, 1.66, .05], fov: 38 },
  Raking: { eye: [-1.75, 1.6, 1.15], at: [.15, 1.68, .1], fov: 50 }, Room: { eye: [3.1, 2.0, 6.6], at: [-.45, 1.45, .4], fov: 60 }, Detail: { eye: [.62, 1.78, 1.25], at: [.1, 1.72, .05], fov: 40 },
};
const SHOP = { Front: { eye: [1.5, 1.95, 5.5], at: [0, 1.62, 3.1], fov: 40 }, Back: { eye: [-1.45, 2.0, .75], at: [0, 1.66, 3.1], fov: 44 }, Side: { eye: [2.6, 1.8, 3.0], at: [0, 1.66, 3.15], fov: 42 } };
const cams = () => shop() ? { ...SHOP, 'Close-up': piece().view.close } : CAMS;
const state = { mount: 'On the wall', mirrors: 'Shown', explode: 0, flaw: .5, coded: true, piece: 'aurora', scene: 'Horizon', cam: { ...CAMS.Front }, play: false, t: 0, speed: 1, finish: 'Silver', accent: 'Same', backing: 'Auto', brushed: 0, bench: true, figure: false, exposure: 1, lamp: 1, all: {} };
for (const s of SCULPTURES) state.all[s.id] = Object.fromEntries(s.params.map(p => [p.key, p.value]));
const DEFAULTS = JSON.parse(JSON.stringify(state.all));
const piece = () => SCULPTURES.find(s => s.id === state.piece), params = () => state.all[state.piece], shop = () => !!piece().machine && state.mount === 'Workshop', scene = () => shop() ? WORKSHOP : SCENES[state.scene];

let R; const canvas = $('#view');
const fail = e => { $('#err').hidden = false; $('#err').textContent = e.message || e; fetch('/log', { method: 'POST', body: String(e.stack || e) }).catch(() => {}); };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));

function lights() {
  const p = params(), z = piece().size?.(p); if (z) return level(scene().lights(z.w, z.h, 'wash'));
  const w = (p.w || (p.r ? p.r*2 : p.size*(p.rings*2+1)))/2-(p.w ? 0 : .02)+.028, h = (p.h || (p.r ? p.r*2 : p.size*(p.rings*2+1)*.9))/2+(p.w ? .028 : .008);
  return level(scene().lights(w, h, !p.w));
}
const level = L => L.map(l => l.k[0] ? { ...l, a: mul(l.a, state.lamp), b: mul(l.b, state.lamp), c: mul(l.c, state.lamp) } : l);
let sceneLights, changed = -1e9, light = false; // changed: when a control last altered the piece; light: the simplified live model is loaded
function updateScene() { changed = performance.now(); const s = scene(); sceneLights = lights(); R.setScene({ ...ROOM, ...s, lights: sceneLights }); }
function updateGeometry(rebuild, settle) {
  if (!state.play && !settle) changed = performance.now(); const live = state.play || (!batch && !settle); light = live;
  const m = new Mesh(), key = sceneLights.find(l => l.k[0]), real = piece().machine ? 1-.12*Math.min(1, state.flaw*2) : 1, F = f => ({ ...FINISHES[f], c: FINISHES[f].c.map(x => x*real), r: state.brushed }), dz = shop() ? BENCH_Z : 0;
  const lod = shop() ? (live ? .5 : 1) : .3;
  piece().build(m, params(), state.t, { light: sub(key.p, CENTER), target: [-key.p[0]*.6, .1, 5.2], view: { mirrors: state.mirrors, explode: shop() ? state.explode : 0, flaw: state.flaw, lod, wall: !shop(), fast: live && !shop() && state.mirrors === 'Shown' } });
  for (let t = 0; t < m.n; t++) for (let v = 0; v < 9; v += 3) { m.d[t*18+v+1] += CENTER[1]; m.d[t*18+v+2] += dz; }
  furnish(m, sceneLights, { ...state, posts: shop() ? { xs: piece().posts(params()), top: CENTER[1]-.12 } : null });
  const back = { Black: [.018, .018, .02], White: [.8, .79, .77], Warm: [.35, .16, .07] }[state.backing === 'Auto' ? (piece().plate || 'Black') : state.backing], c = shop() && state.coded, ply = shop() && state.coded ? [.55, .39, .22] : back;
  const accent = state.accent === 'Same' ? (piece().reverse || state.finish) : state.accent;
  const mats = [{ c: [.03, .03, .033], kind: 0 }, F(state.finish), F(accent), { c: ply, kind: 0 }, { c: [.045, .045, .05], kind: 0 }, { c: [.36, .23, .13], kind: 0 }, { c: [.05, .055, .075], kind: 0 }, { c: [.33, .22, .17], kind: 0 },
    { c: c ? [.72, .2, .03] : [.022, .022, .024], kind: 0 }, { c: c ? [.03, .3, .5] : [.022, .022, .024], kind: 0 }, { c: c ? [.5, .5, .48] : [.022, .022, .024], kind: 0 }, { c: c || shop() ? [.6, .61, .63] : [.1, .1, .11], kind: 3, r: .22 }, { c: [.5, .49, .47], kind: 3, r: .12 }];
  R.setGeometry(m, mats, rebuild);
}
const refresh = () => { updateScene(); updateGeometry(true); };

function camera() {
  const c = state.cam, f = norm(sub(c.at, c.eye)), r = norm(cross(f, [0, 1, 0])), u = cross(r, f), k = Math.tan(c.fov*Math.PI/360), a = canvas.width/canvas.height, kk = a < 1.35 ? k*1.35/a : k;
  return { eye: c.eye, f, r: mul(r, kk*a), u: mul(u, kk), lens: c.lens || 0, focus: c.focus || 1 };
}
function clampEye(e) { return e.map((x, i) => Math.min(ROOM.max[i]-.08, Math.max(ROOM.min[i]+(i === 2 ? .25 : .08), x))); }

// ---------- interactive loop ----------
let last = 0, camMoved = 0, liveScale = .6, batch = false, avg = 28;
function loop(now) {
  if (batch) return; requestAnimationFrame(loop);
  const dt = Math.min(.1, (now-last)/1000); last = now; const active = state.play || now-Math.max(camMoved, changed) < 220;
  if (!active && light) updateGeometry(true, true); // controls are still: load the full model
  if (active && dt) { avg += (dt*1000-avg)*.1; if (avg > 38) liveScale = Math.max(.35, liveScale-.05), avg = 28; else if (avg < 21) liveScale = Math.min(1, liveScale+.05), avg = 26; }
  if (state.play) { state.t += dt*state.speed; updateGeometry(false); $('#time').value = state.t % 60; }
  if (!active && R.nView > 1500) return; // converged, let the GPU rest
  R.render(camera(), { live: active, moving: state.play || now-changed < 220, scale: active ? Math.round(liveScale*20)/20 : 1, exposure: scene().exposure*state.exposure });
  $('#stat').textContent = active ? `live ${Math.round(1000/avg)} fps` : R.nView >= 1500 ? 'finished' : `refining ${R.nView}`;
}
function fit() { const s = $('#stage').getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1.5, 1920/s.width); R.resize(Math.max(16, Math.round(s.width*d)), Math.max(16, Math.round(s.height*d))); }

// ---------- UI ----------
const el = (t, a = {}, ...c) => { const e = Object.assign(document.createElement(t), a); e.append(...c); return e; };
function slider(p, get, set) {
  const f = v => +(+v).toFixed(3), out = el('output', { textContent: f(get()) });
  const i = el('input', { type: 'range', min: p.min, max: p.max, step: p.step, value: get(), oninput() { set(+i.value); out.textContent = f(i.value); } });
  return el('label', { className: 'row' }, el('span', { textContent: p.label }), out, i);
}
function choice(label, opts, key, cb) {
  const g = el('div', { className: 'chips' }); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
  for (const o of opts) { const b = el('button', { type: 'button', textContent: o, onclick() { state[key] = o; cb(); [...g.children].forEach(x => x.setAttribute('aria-pressed', x === b)); } }); b.setAttribute('aria-pressed', state[key] === o); g.append(b); }
  return el('div', { className: 'field' }, el('span', { textContent: label }), g);
}
function check(label, key) { const i = el('input', { type: 'checkbox', checked: state[key], onchange() { state[key] = i.checked; updateGeometry(true); } }); return el('label', { className: 'check' }, i, label); }
function ui() {
  const nav = $('#pieces'); const item = s => { const b = el('button', { type: 'button', onclick() { pick(s.id); } }, el('b', { textContent: s.name }), el('small', { textContent: s.tag })); b.setAttribute('aria-pressed', s.id === state.piece); return b; };
  nav.replaceChildren(el('h2', { textContent: 'With mechanisms' }), ...MACHINES.map(item), el('h2', { textContent: 'New ideas' }), ...CONCEPTS.map(item), el('h2', { textContent: 'Form studies' }), ...STUDIES.map(item));
  $('#blurb').textContent = piece().blurb; const p = params(), geo = () => { updateScene(); updateGeometry(true); };
  $('#form').replaceChildren(...piece().params.filter(d => !d.group).map(d => slider(d, () => p[d.key], v => { p[d.key] = v; geo(); if (piece().machine) readouts(); })), el('button', { type: 'button', className: 'plain', textContent: 'Reset form', onclick() { Object.assign(p, DEFAULTS[state.piece]); geo(); ui(); } }));
  machineUI(geo);
  const mat = () => updateGeometry(false);
  $('#surface').replaceChildren(choice('Finish', Object.keys(FINISHES), 'finish', mat), ...(['corona', 'aurora', 'reed', 'eclipse'].includes(state.piece) ? [choice({ corona: 'Inner ring', aurora: 'Reverse side', reed: 'Reverse side', eclipse: 'Inner disc' }[state.piece], ['Same', ...Object.keys(FINISHES)], 'accent', mat)] : []), choice('Backing', ['Auto', 'Black', 'White', 'Warm'], 'backing', mat), slider({ label: 'Brushed', min: 0, max: .15, step: .002 }, () => state.brushed, v => { state.brushed = v; mat(); }));
  $('#lightbox').hidden = shop(); $('#light').replaceChildren(choice('Setting', Object.keys(SCENES), 'scene', () => { refresh(); ui(); }), el('p', { className: 'note', textContent: SCENES[state.scene].note }), slider({ label: 'Lamp level', min: 0, max: 3, step: .05 }, () => state.lamp, v => { state.lamp = v; updateScene(); }), slider({ label: 'Exposure', min: .2, max: 4, step: .05 }, () => state.exposure, v => state.exposure = v));
  $('#room').replaceChildren(check('Bench', 'bench'), check('Visitor for scale', 'figure'));
  $('#cams').replaceChildren(...Object.keys(cams()).map(k => el('button', { type: 'button', textContent: k, onclick() { state.cam = { ...cams()[k] }; R.resetView(); } })));
}
function pick(id) { const was = shop(); state.piece = id; if (shop() !== was) state.cam = { ...cams().Front }; refresh(); ui(); }
let readTimer; function readouts() { clearTimeout(readTimer); readTimer = setTimeout(() => { const a = piece().analyse?.(params()); if (!a) return; $('#verdict').textContent = a.ok ? 'Works through its full travel' : 'Will not work at these settings'; $('#verdict').className = a.ok ? 'good' : 'bad'; $('#readout').replaceChildren(...a.rows.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])); parts(); }, 120); }
const grab = (data, name, type) => { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
function parts() {
  const b = piece().bom(params()), tr = (n, what, note, btn) => el('li', {}, el('b', { textContent: n }), el('span', {}, what, note ? el('small', { textContent: note }) : ''), btn || ''), dl = (t, f, name) => { const x = el('button', { type: 'button', textContent: t, onclick: f }); x.setAttribute('aria-label', `Download ${name} as ${t}`); return x; };
  $('#print').replaceChildren(...b.print.map(([n, what, file, make]) => tr(n, what, '', make && dl('STL', () => grab(stl(make()), `${state.piece}-${file}.stl`, 'model/stl'), what))));
  $('#cut').replaceChildren(...(b.cut || []).map(([what, file, make]) => tr(1, what, '', dl('SVG', () => grab(make(), `${state.piece}-${file}.svg`, 'image/svg+xml'), what)))); $('#cutbox').hidden = !b.cut;
  $('#buy').replaceChildren(...b.buy.map(([n, what, note]) => tr(n, what, note)));
}
function machineUI(geo) {
  const s = piece(), on = !!s.machine; $('#machine').hidden = $('#partsbox').hidden = !on; if (!on) return; const p = params(), again = () => { geo(); readouts(); };
  $('#mname').textContent = `Mechanism: ${s.machine.toLowerCase()}`; $('#how').textContent = s.how;
  $('#mview').replaceChildren(choice('View', ['On the wall', 'Workshop'], 'mount', () => { state.cam = { ...cams().Front }; refresh(); ui(); }), choice('Mirrors', ['Shown', 'Half', 'Hidden'], 'mirrors', () => updateGeometry(true)), ...(shop() ? [slider({ label: 'Pull apart', min: 0, max: 1, step: .01 }, () => state.explode, v => { state.explode = v; updateGeometry(false); }), check('Colour parts by job', 'coded')] : []));
  $('#inputs').replaceChildren(...s.params.filter(d => d.group).map(d => slider(d, () => p[d.key], v => { p[d.key] = v; again(); })));
  $('#flaw').replaceChildren(slider({ label: 'Real mirror flaws (°)', min: 0, max: 2, step: .05 }, () => state.flaw, v => { state.flaw = v; updateGeometry(false); })); readouts();
}
function bind() {
  const play = $('#play'), setPlay = v => { const was = state.play; state.play = v; if (was && !v) updateGeometry(true); play.textContent = v ? 'Pause' : 'Play'; }; play.onclick = () => setPlay(!state.play);
  $('#time').oninput = e => { setPlay(false); state.t = +e.target.value; updateGeometry(false); };
  $('#speed').oninput = e => state.speed = +e.target.value;
  $('#save').onclick = async () => { const n = `${state.piece}-${state.scene}-${Date.now().toString(36)}`.toLowerCase().replace(/\W+/g, '-'); $('#save').textContent = await save(n) ? 'Saved to renders/' : 'Downloaded'; setTimeout(() => $('#save').textContent = 'Save image', 1800); };
  $('#hide').onclick = () => { document.body.classList.toggle('bare'); fit(); };
  addEventListener('keydown', e => { if (/INPUT|BUTTON/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); setPlay(!state.play); } if (e.key === 'h') $('#hide').click(); if (+e.key >= 1 && +e.key <= MACHINES.length) pick(MACHINES[e.key-1].id); });
  let drag; canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; };
  canvas.onpointerup = canvas.onpointercancel = () => drag = null;
  canvas.onpointermove = e => { if (!drag) return; const dx = e.clientX-drag.x, dy = e.clientY-drag.y, c = state.cam; drag.x = e.clientX; drag.y = e.clientY; const o = sub(c.eye, c.at), L = Math.hypot(...o);
    if (drag.pan) { const k = camera(), s = 2*L/canvas.clientHeight, m = add(mul(norm(k.r), -dx*s*.4), mul(norm(k.u), dy*s*.4)); c.eye = clampEye(add(c.eye, m)); c.at = add(c.at, m); }
    else { const th = Math.atan2(o[0], o[2])-dx*.005, ph = Math.min(1.45, Math.max(-1.2, Math.asin(o[1]/L)+dy*.005)); c.eye = clampEye(add(c.at, [L*Math.cos(ph)*Math.sin(th), L*Math.sin(ph), L*Math.cos(ph)*Math.cos(th)])); }
    camMoved = performance.now(); R.resetView(); };
  canvas.addEventListener('wheel', e => { e.preventDefault(); const c = state.cam; c.eye = clampEye(add(c.at, mul(sub(c.eye, c.at), Math.exp(e.deltaY*.001)))); camMoved = performance.now(); R.resetView(); }, { passive: false });
  new ResizeObserver(() => batch || fit()).observe($('#stage'));
}
async function save(name) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  try { const r = await fetch('/save?name='+encodeURIComponent(name), { method: 'POST', body: blob }); if (r.ok) return true; } catch {}
  const a = el('a', { href: URL.createObjectURL(blob), download: name+'.png' }); a.click(); return false;
}
// ---------- batch stills: /?batch=tools/shots.json ----------
async function runBatch(url) {
  batch = true; const jobs = await (await fetch(url)).json(); const base = JSON.parse(JSON.stringify(state));
  for (const j of jobs) {
    Object.assign(state, JSON.parse(JSON.stringify(base)), j); state.all[state.piece] = { ...DEFAULTS[state.piece], ...j.params }; state.cam = { ...(typeof j.cam === 'string' ? cams()[j.cam] : j.cam || CAMS.Front) };
    R.resize(j.w || 1200, j.h || 800); refresh(); const t0 = performance.now();
    for (let i = 0; i < (j.spp || 120); i++) { R.render(camera(), { exposure: scene().exposure*state.exposure }); R.sync(); if (i % 8 === 0) await new Promise(r => setTimeout(r)); }
    await save(j.name); await fetch('/log', { method: 'POST', body: `${j.name} ${((performance.now()-t0)/1000).toFixed(1)}s tris=${R.bvh.n} ${j.probe ? R.probe()+' W='+R.wView+','+R.wCaustic+' n='+R.bvh.nodes.length : ''}` });
  }
  await fetch('/log', { method: 'POST', body: 'BATCH DONE' });
}
try {
  R = new Renderer(canvas); await R.ready(); $('#load').hidden = true; const q = new URLSearchParams(location.search);
  if (q.get('piece') && state.all[q.get('piece')]) state.piece = q.get('piece'); if (SCENES[q.get('scene')]) state.scene = q.get('scene');
  if (q.get('batch')) runBatch(q.get('batch')).catch(fail);
  else { fit(); refresh(); ui(); bind(); requestAnimationFrame(loop); window.__app = { state, R, refresh, camera, updateGeometry, scene, pick, cams, stop: () => batch = true }; }
} catch (e) { fail(e); }
