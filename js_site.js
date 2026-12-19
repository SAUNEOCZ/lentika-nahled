/* Lenti-ka – společný skript: želé kuličky, zaostřování textu, brýle-lupa,
   větší písmo, mobilní menu, cookies, dnešní den v otevírací době, galerie. */
{
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const store = {
 get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
 set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};

/* ---------- tvar brýlí (sdílí ho i hra) ---------- */
// Obrys jednoho skla v násobcích poloměru R; m = 1 pravé sklo, m = -1 levé (zrcadlově).
const LENS = [[-.95, -.6], [-.55, -.8], [.55, -.86], [1, -.66], [1.2, -.4], [1.16, .32], [.86, .66], [.55, .98], [-.42, 1], [-.76, .72], [-1.02, .46], [-1.1, -.36], [-.95, -.6]];
function lensD(cx, cy, R, m) {
 const f = ([x, y]) => `${(cx + m * x * R).toFixed(1)} ${(cy + y * R).toFixed(1)}`;
 let d = 'M' + f(LENS[0]);
 for (let i = 1; i < LENS.length; i += 3) d += `C${f(LENS[i])} ${f(LENS[i + 1])} ${f(LENS[i + 2])}`;
 return d + 'Z';
}
function specs(R) {
 const o = 1.22 * R, n = v => (v * R).toFixed(1);
 const glare = cx => [[-.2, -1.1, .14, -1.1, -.56, 1.1, -.9, 1.1], [.3, -1.1, .42, -1.1, -.28, 1.1, -.4, 1.1]]
  .map(p => `M${(cx + p[0] * R).toFixed(1)} ${n(p[1])}L${(cx + p[2] * R).toFixed(1)} ${n(p[3])}L${(cx + p[4] * R).toFixed(1)} ${n(p[5])}L${(cx + p[6] * R).toFixed(1)} ${n(p[7])}Z`).join('');
 return {
  lenses: lensD(-o, 0, R, -1) + lensD(o, 0, R, 1),
  bridge: `M${n(-.3)} ${n(-.5)}Q0 ${n(-.88)} ${n(.3)} ${n(-.5)}`,
  temples: `M${n(-2.2)} ${n(-.62)}L${n(-2.7)} ${n(-.84)}M${n(2.2)} ${n(-.62)}L${n(2.7)} ${n(-.84)}`,
  glare: glare(-o) + glare(o),
  pads: [[-.36, .12], [.36, .12]].map(([x, y]) => ({ x: x * R, y: y * R, rx: .07 * R, ry: .14 * R })),
  hinges: [[-2.2, -.62], [2.2, -.62]].map(([x, y]) => ({ x: x * R, y: y * R, r: .1 * R })),
  w: .17 * R
 };
}
window.lentikaSpecs = specs;

/* ---------- želé kuličky ---------- */
class Dot {
 constructor(el) {
  this.el = el; this.svg = el instanceof SVGElement;
  if (this.svg) { this.cx = +el.getAttribute('cx'); this.cy = +el.getAttribute('cy'); this.r = +el.getAttribute('r'); }
  else this.r = (el.offsetWidth || 20) / 2;
  this.g = 230 * this.r; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.s = 0; this.sv = 0; this.q = []; this.air = false; this.wait = 0;
 }
 hop(dx, h) { // dx, h v násobcích poloměru
  const v = Math.sqrt(2 * this.g * h * this.r), t = 2 * v / this.g;
  this.vy = -v; this.vx = dx * this.r / t; this.air = true; this.sv -= 3;
 }
 dance(list) { this.q = list.slice(); if (!this.air && this.wait <= 0) this.next(); }
 next() { if (this.q.length) { const [dx, h] = this.q.shift(); this.hop(dx, h); } }
 get busy() { return this.air || this.wait > 0 || this.q.length || Math.abs(this.s) > .002 || Math.abs(this.sv) > .02 || Math.abs(this.x) > .05; }
 step(dt) {
  const u0 = Math.sqrt(this.g * this.r);
  if (this.air) {
   this.vy += this.g * dt; this.x += this.vx * dt; this.y += this.vy * dt;
   if (this.y >= 0 && this.vy > 0) {
    const u = this.vy / u0;
    this.y = 0; this.sv += u * 1.05;
    if (this.q.length) { this.vy = 0; this.vx = 0; this.air = false; this.wait = .07; }
    else if (u > 1.6) { this.vy = -this.vy * .32; this.vx *= .3; }
    else { this.vy = 0; this.vx = 0; this.air = false; }
   }
  } else if (!this.hold && Math.abs(this.x) > .05) this.x += (0 - this.x) * Math.min(1, dt * 6);
  if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.next(); }
  this.sv += (-520 * this.s - 13 * this.sv) * dt; this.s += this.sv * dt;
  this.s = Math.max(-.32, Math.min(.42, this.s));
 }
 draw() {
  let sy = 1 - this.s;
  if (this.air) sy += Math.min(.22, Math.abs(this.vy) / Math.sqrt(this.g * this.r) * .03);
  const sx = 1 / sy;
  if (this.svg) this.el.setAttribute('transform', `translate(${(this.cx + this.x).toFixed(2)} ${(this.cy + this.r + this.y).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-this.cx} ${-this.cy - this.r})`);
  else this.el.style.transform = `translate(${this.x.toFixed(1)}px,${this.y.toFixed(1)}px) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
 }
}

const groups = [...document.querySelectorAll('[data-jelly]')].map(box => ({
 box, kind: box.dataset.jelly, visible: false, seen: false, timer: rnd(.5, 2),
 dots: [...box.querySelectorAll(box instanceof SVGElement ? '.dot' : '.jd')].map(el => new Dot(el))
}));
const all = groups.flatMap(g => g.dots);
for (const d of all) d.el.addEventListener('pointerdown', e => { e.preventDefault(); if (!reduce) d.dance([[rnd(-2, 2), rnd(8, 13)]]); kick(); });

// příchod kuliček do loga na úvodu: skutečná balistika (gravitace, odrazy se ztrátou energie)
const hero = groups.find(g => g.kind === 'hero');
const NS = 'http://www.w3.org/2000/svg';
const E_FLOOR = .62, E_WALL = .75;
function solve(a, b, c) { const D = b * b - 4 * a * c; if (D < 0) return []; const s = Math.sqrt(D); return [(-b - s) / (2 * a), (-b + s) / (2 * a)].filter(t => t > 1e-4); }
// Z bodu dopadu B na spodní hraně počítá dráhu zpět v čase, dokud kulička nevyletí z obrazovky.
function plan(T, R, g, W, yF, type) {
 const top = -3 * R, open = type === 'L' || type === 'R' ? type : '';
 let xb = type === 'L' || type === 'WL' ? rnd(.03, .14) * W : type === 'R' || type === 'WR' ? W - rnd(.03, .14) * W : T.x + rnd(-.25, .25) * W;
 xb = Math.max(R * 1.5, Math.min(W - R * 1.5, xb));
 const h = rnd(.6, 1.6) * Math.max(40, R * 6);
 const H1 = yF - (T.y - h), v0 = Math.sqrt(2 * g * H1), t1 = v0 / g, t2 = Math.sqrt(2 * h / g);
 const vx = (T.x - xb) / (t1 + t2);
 const segs = [{ p: { x: xb, y: yF }, v: { x: vx, y: -v0 }, d: t1 + t2, hit: { k: 'land', n: g * t2 } }];
 let p = { x: xb, y: yF }, v = { x: vx, y: v0 / E_FLOOR }, hit = { k: 'floor', n: v0 / E_FLOOR };
 for (let i = 0; i < 8; i++) {
  const c = [];
  for (const t of solve(.5 * g, -v.y, p.y - top)) c.push([t, 'in']);
  for (const t of solve(.5 * g, -v.y, p.y - yF)) c.push([t, 'floor']);
  if (v.x > 0) { const x = open === 'L' ? -3 * R : R; c.push([(p.x - x) / v.x, open === 'L' ? 'in' : 'wall']); }
  if (v.x < 0) { const x = open === 'R' ? W + 3 * R : W - R; c.push([(p.x - x) / v.x, open === 'R' ? 'in' : 'wall']); }
  const [t, k] = c.filter(a => a[0] > 1e-4).sort((a, b) => a[0] - b[0])[0] || [];
  if (!k) return null;
  const q = { x: p.x - v.x * t, y: p.y - v.y * t + .5 * g * t * t }, w = { x: v.x, y: v.y - g * t };
  segs.unshift({ p: q, v: w, d: t, hit });
  if (k === 'in') return segs;
  if (k === 'floor') { v = { x: w.x, y: -w.y / E_FLOOR }; hit = { k: 'floor', n: v.y }; }
  else { v = { x: -w.x / E_WALL, y: w.y }; hit = { k: 'wall', n: Math.abs(v.x) }; }
  p = q;
 }
 return null;
}
function arrive() {
 const sec = document.querySelector('.hero'), sr = sec.getBoundingClientRect();
 if (reduce || sr.top > innerHeight * .5 || sr.bottom < innerHeight * .3) { hero.dots.forEach(d => d.el.style.opacity = 1); return; }
 const W = sr.width, floor = Math.min(sr.height, innerHeight - sr.top);
 const scale = hero.box.getBoundingClientRect().width / 222;
 const ov = document.createElementNS(NS, 'svg'); ov.setAttribute('class', 'fly'); ov.setAttribute('aria-hidden', 'true'); sec.appendChild(ov);
 const types = ['T', 'L', 'R', 'WL', 'WR'].sort(() => Math.random() - .5);
 const fl = hero.dots.map((d, i) => {
  const b = d.el.getBoundingClientRect(), R = d.r * scale, g = d.g * scale;
  const T = { x: b.left + b.width / 2 - sr.left, y: b.top + b.height / 2 - sr.top };
  let segs = null;
  for (let j = 0; j < 5 && !segs; j++) segs = plan(T, R, g, W, floor - R, types[(i + j) % types.length]);
  if (!segs) { const t = Math.sqrt(2 * (T.y + 3 * R) / g); segs = [{ p: { x: T.x, y: -3 * R }, v: { x: 0, y: 0 }, d: t, hit: { k: 'land', n: g * t } }]; }
  const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', R); c.setAttribute('fill', getComputedStyle(d.el).fill); ov.appendChild(c);
  return { d, c, segs, R, g, scale, i: 0, t: -(.45 + i * rnd(.28, .42)), sy: 0, svy: 0, sx: 0, svx: 0 };
 });
 let lt = performance.now();
 function step(now) {
  const dt = Math.min(.25, (now - lt) / 1000); lt = now;
  let alive = false;
  for (const f of fl) {
   if (f.done) continue;
   alive = true; f.t += dt;
   if (f.t < 0) { f.c.setAttribute('transform', 'translate(-999 -999)'); continue; }
   while (f.i < f.segs.length && f.t >= f.segs[f.i].d) {
    const s = f.segs[f.i], hit = s.hit; f.t -= s.d; f.i++;
    if (hit.k === 'floor') f.svy += hit.n * .003;
    if (hit.k === 'wall') f.svx += hit.n * .003;
    if (hit.k === 'land') { // předání skutečné kuličce v logu: dopadne, zmáčkne se a usadí
     f.done = true; f.c.remove(); const d = f.d;
     d.el.style.opacity = 1; d.hold = false; d.x = 0; d.y = -.01; d.vx = 0; d.vy = hit.n / f.scale; d.air = true; d.q = []; kick();
     break;
    }
   }
   if (f.done) continue;
   const s = f.segs[f.i], t = f.t, x = s.p.x + s.v.x * t, y = s.p.y + s.v.y * t + .5 * f.g * t * t, vx = s.v.x, vy = s.v.y + f.g * t;
   for (let n = Math.ceil(dt / .008), h = dt / n; n > 0; n--) for (const k of ['x', 'y']) { const S = 's' + k, V = 'sv' + k; f[V] += (-520 * f[S] - 13 * f[V]) * h; f[S] = Math.max(-.3, Math.min(.45, f[S] + f[V] * h)); }
   const sp = Math.hypot(vx, vy), k = Math.min(.18, sp / f.g * .045), ang = Math.atan2(vy, vx) * 180 / Math.PI;
   const qy = 1 - f.sy, qx = 1 - f.sx;
   f.c.setAttribute('transform', `translate(${x.toFixed(1)} ${(y + f.R * f.sy).toFixed(1)}) scale(${(qx / qy).toFixed(3)} ${(qy / qx).toFixed(3)}) rotate(${ang.toFixed(1)}) scale(${(1 + k).toFixed(3)} ${(1 / (1 + k)).toFixed(3)})`);
  }
  if (alive) requestAnimationFrame(step); else ov.remove();
 }
 requestAnimationFrame(step);
}
if (hero) {
 hero.timer = 9;
 if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(arrive, 300)); else setTimeout(arrive, 600);
}

// špendlík na mapě spadne shora, když na mapu poprvé dojedete
function drop(g) { for (const d of g.dots) { d.y = -260; d.vy = 0; d.vx = 0; d.air = true; d.q = []; } }

// tanec v rytmu: občas kuličky ve skupině poskočí
function beat(g) {
 if (g.kind === 'hero') g.dots.forEach((d, i) => setTimeout(() => d.dance([[0, 5], [0, 2.5]]), i * 140));
 else if (g.kind === 'logo') { const d = g.dots[Math.floor(Math.random() * g.dots.length)]; d.dance([[0, 6]]); }
 else if (g.kind === 'float') g.dots.forEach(d => { if (Math.random() < .6) d.dance([[rnd(-1.5, 1.5), rnd(3, 7)], [rnd(-1, 1), rnd(1.5, 3)]]); });
 else if (g.kind === 'pin') g.dots.forEach(d => d.dance([[0, 3], [0, 1.2]]));
 else g.dots.forEach((d, i) => setTimeout(() => d.dance([[0, 2.2]]), i * 160));
}
for (const g of groups) if (g.kind === 'logo') g.box.closest('a,div')?.addEventListener('pointerenter', () => { if (!reduce) { g.dots.forEach((d, i) => setTimeout(() => d.dance([[0, 7], [0, 3]]), i * 70)); kick(); } });

const io = new IntersectionObserver(es => {
 for (const e of es) {
  const g = groups.find(g => g.box === e.target); if (!g) continue;
  const was = g.visible; g.visible = e.isIntersecting;
  if (g.visible && !was && g.kind !== 'hero' && !reduce) {
   if (g.kind === 'pin' && !g.seen) { drop(g); g.timer = rnd(4, 6); } else g.timer = rnd(.2, .8);
   g.seen = true; kick();
  }
 }
}, { threshold: .25 });
groups.forEach(g => io.observe(g.box));

let last = 0, running = false;
function frame(t) {
 const dt = Math.min(.1, (t - last) / 1000 || .016); last = t;
 let busy = false;
 for (const g of groups) {
  if (!g.visible) continue;
  g.timer -= dt;
  if (g.timer <= 0) { beat(g); g.timer = g.kind === 'hero' ? 5.5 : g.kind === 'logo' ? rnd(4, 9) : g.kind === 'pin' ? rnd(4, 7) : rnd(2.5, 5); }
  busy = true;
  for (const d of g.dots) { if (d.busy) { const n = Math.ceil(dt / .008); for (let i = 0; i < n; i++) d.step(dt / n); d.draw(); } }
 }
 if (busy) requestAnimationFrame(frame); else running = false;
}
function kick() { if (!running && !reduce) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
if (!reduce) kick();

/* ---------- podtitul loga: ordinace / optika ---------- */
const subs = document.querySelectorAll('.intro .sub span');
let si = 0;
if (subs.length === 2 && !reduce) setInterval(() => { subs[si].classList.add('off'); si = 1 - si; subs[si].classList.remove('off'); }, 3200);

/* ---------- zaostřování textu podle polohy na obrazovce ---------- */
const foc = [...document.querySelectorAll('[data-focus]')];
function focus() {
 const vh = innerHeight;
 for (const el of foc) {
  const r = el.getBoundingClientRect();
  if (r.bottom < -100 || r.top > vh + 100) continue;
  const c = r.top + r.height / 2, n = Math.min(1, Math.max(0, Math.abs(c - vh * .45) - vh * .2) / (vh * .3));
  const b = n * +el.dataset.focus;
  el.style.filter = b > .3 ? `blur(${b.toFixed(1)}px)` : '';
  el.style.opacity = (1 - n * .45).toFixed(2);
 }
}
let fq = false;
if (!reduce && foc.length) { addEventListener('scroll', () => { if (!fq) { fq = true; requestAnimationFrame(() => { fq = false; focus(); }); } }, { passive: true }); addEventListener('resize', focus); focus(); }

/* ---------- optika: brýle jako lupa nad optotypem ---------- */
document.querySelectorAll('svg.lens').forEach((svg, idx) => {
 const R = 64, S = specs(R), id = 'lc' + idx;
 svg.insertAdjacentHTML('beforeend', `
  <defs><clipPath id="${id}"><path class="cl" d="${S.lenses}"/></clipPath></defs>
  <use href="#chart${idx}" filter="url(#blr${idx})" opacity=".55"/>
  <g clip-path="url(#${id})"><g class="inner"><rect x="-400" y="-400" width="1400" height="1400" fill="#f6fbff"/><use href="#chart${idx}"/></g>
   <path class="gl" d="${S.glare}" fill="#fff" opacity=".35"/></g>
  <g class="fr" stroke-linecap="round" stroke-linejoin="round" fill="none">
   <path d="${S.temples}" stroke="#003A50" stroke-width="${S.w}"/>
   <path d="${S.lenses}" stroke="#003A50" stroke-width="${S.w}"/>
   <path d="${S.lenses}" stroke="#ffffff" stroke-opacity=".28" stroke-width="${(S.w * .25).toFixed(1)}" transform="translate(0 -3)"/>
   <path d="${S.bridge}" stroke="#003A50" stroke-width="${S.w}"/>
   ${S.hinges.map(h => `<circle cx="${h.x}" cy="${h.y}" r="${h.r}" fill="#C3007A" stroke="none"/>`).join('')}
   ${S.pads.map(p => `<ellipse cx="${p.x}" cy="${p.y}" rx="${p.rx}" ry="${p.ry}" fill="#003A50" fill-opacity=".25" stroke="none"/>`).join('')}
  </g>`);
 const fr = svg.querySelector('.fr'), cl = svg.querySelector('.cl'), gl = svg.querySelector('.gl');
 const host = svg.closest('.door,.lensbox') || svg;
 let tx = 300, ty = 250, lx = 300, ly = 250, hover = false, on = true;
 const t0 = performance.now() + idx * 1700;
 const place = (a, b) => { const v = `translate(${a.toFixed(1)} ${b.toFixed(1)})`; fr.setAttribute('transform', v); cl.setAttribute('transform', v); gl.setAttribute('transform', v); };
 host.addEventListener('pointermove', e => {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  tx = Math.max(170, Math.min(430, p.x)); ty = Math.max(90, Math.min(380, p.y)); hover = true;
 });
 host.addEventListener('pointerleave', () => { hover = false; });
 function tick(now) {
  if (!hover) { const s = (now - t0) / 1000; tx = 300 + Math.sin(s * .7) * 90; ty = 210 + Math.sin(s * 1.1) * 60; }
  lx += (tx - lx) * .08; ly += (ty - ly) * .08; place(lx, ly);
  if (on) requestAnimationFrame(tick);
 }
 if (reduce) place(300, 235);
 else new IntersectionObserver(es => { const was = on; on = es[0].isIntersecting; if (on && !was) requestAnimationFrame(tick); }).observe(host);
 if (!reduce) requestAnimationFrame(tick);
});

/* ---------- větší písmo ---------- */
const root = document.documentElement;
let fs = +store.get('lentika-fs') || 0;
const fsText = ['Větší písmo', 'Ještě větší', 'Běžné písmo'], fsIcon = ['A<sup>+</sup>', 'A<sup>++</sup>', 'A'];
const fsLabels = ['Zvětšit písmo', 'Zvětšit písmo ještě víc', 'Vrátit běžnou velikost písma'];
function applyFs() {
 root.classList.remove('fs1', 'fs2'); if (fs) root.classList.add('fs' + fs);
 document.querySelectorAll('.fsbtn').forEach(b => { b.setAttribute('aria-label', fsLabels[fs]); b.title = fsLabels[fs]; b.setAttribute('aria-pressed', fs > 0);
  const l = b.querySelector('.lbl'), i = b.querySelector('.ic'); if (l) l.textContent = fsText[fs]; if (i) i.innerHTML = fsIcon[fs]; });
}
document.querySelectorAll('.fsbtn').forEach(b => b.addEventListener('click', () => { fs = (fs + 1) % 3; store.set('lentika-fs', fs); applyFs(); focus(); }));
applyFs();

/* ---------- mobilní menu ---------- */
const nav = document.querySelector('nav.main'), mb = document.querySelector('.menubtn');
if (nav && mb) {
 mb.addEventListener('click', () => { const o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); mb.textContent = o ? '✕' : '☰'; });
 nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); mb.setAttribute('aria-expanded', false); mb.textContent = '☰'; } });
}

/* ---------- cookies ---------- */
// Nezbytné: nastavení písma, rekord ve hře a tato volba. Statistiky se zapnou jen se souhlasem.
const ck = document.getElementById('cookie');
function consent() { try { return JSON.parse(store.get('lentika-consent')); } catch (e) { return null; } }
function saveConsent(stats) {
 const c = { stats: !!stats, at: new Date().toISOString().slice(0, 10) };
 store.set('lentika-consent', JSON.stringify(c)); ck.hidden = true;
 window.lentikaConsent = c; dispatchEvent(new CustomEvent('lentika:consent', { detail: c }));
 // Po nasazení: když c.stats, načíst sem měřicí skript (např. Google Analytics).
}
if (ck) {
 const opts = ck.querySelector('.opts'), stats = ck.querySelector('#ck-stats'), more = ck.querySelector('[data-ck=more]');
 const open = full => { const c = consent(); stats.checked = !!(c && c.stats); opts.hidden = !full; more.textContent = full ? 'Uložit výběr' : 'Nastavení'; ck.hidden = false; };
 ck.addEventListener('click', e => {
  const b = e.target.closest('[data-ck]'); if (!b) return;
  if (b.dataset.ck === 'all') saveConsent(true);
  else if (b.dataset.ck === 'min') saveConsent(false);
  else if (opts.hidden) open(true); else saveConsent(stats.checked);
 });
 document.querySelectorAll('.ckopen').forEach(b => b.addEventListener('click', () => open(true)));
 const c = consent(); if (c) window.lentikaConsent = c; else open(false);
}

/* ---------- dnešní den v otevírací době ---------- */
const today = new Date().getDay();
document.querySelectorAll('.week li[data-d]').forEach(li => { if (li.dataset.d.split(',').includes(String(today))) li.classList.add('today'); });

/* ---------- galerie: šipky ---------- */
document.querySelectorAll('[data-gal]').forEach(b => b.addEventListener('click', () => {
 const g = document.getElementById(b.dataset.gal), first = g.firstElementChild;
 g.scrollBy({ left: (first ? first.offsetWidth + 14 : 300) * +b.dataset.dir, behavior: reduce ? 'auto' : 'smooth' });
}));
document.querySelectorAll('.gal').forEach(g => g.addEventListener('keydown', e => {
 if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); g.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * g.firstElementChild.offsetWidth, behavior: reduce ? 'auto' : 'smooth' }); }
}));
}

/* ---------- galerie: fotky na kliknutí ---------- */
(() => {
 const pics = [...document.querySelectorAll('.gal img, .shot img, img.pic, .portrait img, .lensbox img, .door img')].filter(i => !i.closest('a'));
 if (!pics.length) return;
 const dlg = document.createElement('dialog');
 dlg.className = 'lbox';
 dlg.setAttribute('aria-label', 'Galerie fotek');
 dlg.innerHTML = '<figure><img alt=""><figcaption><span class="cap"></span><span class="num"></span></figcaption></figure>' +
  '<button type="button" class="lb-x" aria-label="Zavřít galerii">×</button>' +
  '<button type="button" class="lb-p" aria-label="Předchozí fotka">←</button>' +
  '<button type="button" class="lb-n" aria-label="Další fotka">→</button>';
 document.body.appendChild(dlg);
 const im = dlg.querySelector('img'), cap = dlg.querySelector('.cap'), num = dlg.querySelector('.num');
 let i = 0, opener = null;
 function show(k, dir) {
  i = (k + pics.length) % pics.length;
  const p = pics[i];
  im.classList.remove('in', 'fromL', 'fromR'); void im.offsetWidth;
  im.src = p.currentSrc || p.src; im.alt = p.alt;
  im.classList.add('in', dir < 0 ? 'fromL' : dir > 0 ? 'fromR' : 'zoom');
  cap.textContent = p.alt; num.textContent = (i + 1) + ' / ' + pics.length;
  [i - 1, i + 1].forEach(n => { const q = pics[(n + pics.length) % pics.length]; const pre = new Image(); pre.src = q.currentSrc || q.src; });
 }
 function open(k) { opener = document.activeElement; show(k, 0); dlg.showModal(); document.documentElement.classList.add('lb-open'); }
 function close() { dlg.close(); }
 dlg.addEventListener('close', () => { document.documentElement.classList.remove('lb-open'); opener && opener.focus && opener.focus(); });
 pics.forEach((p, k) => {
  p.classList.add('zoomable'); p.tabIndex = 0; p.setAttribute('role', 'button');
  p.setAttribute('aria-label', 'Zvětšit fotku: ' + p.alt);
  p.addEventListener('click', () => open(k));
  p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(k); } });
 });
 dlg.querySelector('.lb-x').onclick = close;
 dlg.querySelector('.lb-p').onclick = () => show(i - 1, -1);
 dlg.querySelector('.lb-n').onclick = () => show(i + 1, 1);
 dlg.addEventListener('click', e => { if (e.target === dlg || e.target.tagName === 'FIGURE') close(); });
 dlg.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1, -1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1, 1); }
 });
 let sx = null, sy = 0;
 dlg.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
 dlg.addEventListener('pointerup', e => {
  if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
 });
})();
