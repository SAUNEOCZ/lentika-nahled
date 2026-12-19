/* Lenti-ka – hra s kuličkami, orientační test zraku a dětský režim. Potřebuje js/site.js (tvar brýlí). */
{
const cv = document.getElementById('game');
if (cv) {
const ctx = cv.getContext('2d'), stage = document.getElementById('stage');
const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const COLS = ['#C3007A', '#68A7DD', '#A0BF38', '#E6B041'];
const LETTERS = ['E', 'F P', 'T O Z', 'L P E D', 'P E C F D'];
const GAPS = [16, 12, 9, 7, 5.5, 4.2, 3.2, 2.5, 1.9, 1.4]; // velikost mezery kroužku v px, 10 úrovní
let W = 600, H = 400, dpr = 1, mode = '', play = false, score = 0, lives = 3, px = 300, balls = [], pops = [], spawn = 0, smudge = 0, gl = 0, keys = {}, best = 0, inView = false, gR = 0, G = null;
let T = null; // stav testu
try { best = +localStorage.getItem('lentika-best') || 0; } catch (e) {}
const kul = n => `${n} ${n === 1 ? 'kulička' : n >= 2 && n <= 4 ? 'kuličky' : 'kuliček'}`;

function size() { dpr = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); px = Math.min(Math.max(px, 60), W - 60); if (!play) draw(); }
new ResizeObserver(size).observe(cv);
new IntersectionObserver(es => { inView = es[0].intersectionRatio > .4; }, { threshold: [0, .4, .8] }).observe(stage);

const kids = () => mode === 'deti';
const LR = () => Math.max(22, Math.min(34, W * .052)) * (kids() ? 1.4 : 1);
const diop = () => kids() ? 0 : Math.floor(score / 5) * .5;
const blurPx = () => 3 + diop() * 5;
// brýle: cesty se přepočítají jen při změně velikosti skel
function geo(R) { if (R !== gR) { gR = R; const S = window.lentikaSpecs(R); G = { S, lenses: new Path2D(S.lenses), bridge: new Path2D(S.bridge), temples: new Path2D(S.temples), glare: new Path2D(S.glare) }; } return G; }

function overlay(title, html, buttons) {
 $('otitle').textContent = title; $('otext').innerHTML = html;
 $('obtns').innerHTML = buttons.map((b, i) => `<button class="btn ${b[2] || ''}" type="button" data-i="${i}">${b[0]}</button>`).join('');
 [...$('obtns').children].forEach((el, i) => el.addEventListener('click', buttons[i][1]));
 $('best').textContent = best ? `Rekord ve hře: ${kul(best)}` : '';
 $('over').hidden = false; $('ans').hidden = true; $('stop').hidden = true; stage.classList.remove('on');
 if (inView) $('obtns').firstElementChild?.focus({ preventScroll: true });
}
function menu() {
 play = false; mode = ''; balls = []; pops = []; draw(); hud();
 overlay('Vyberte si', 'Zahrajte si, vyzkoušejte orientační test zraku, nebo pusťte dětem pomalou hru bez prohrávání.',
  [['Hrát', () => start('hra')], ['Test zraku', testIntro, 'alt'], ['Dětský režim', () => start('deti'), 'lite']]);
}
function hud() {
 const L = $('lives');
 if (mode === 'test' && T) { $('score').textContent = `${T.eye ? 'Levé' : 'Pravé'} oko`; $('diop').textContent = `úroveň ${T.lvl + 1} z ${GAPS.length}`; L.hidden = true; return; }
 $('score').textContent = mode ? kul(score) : ''; $('diop').textContent = mode === 'hra' ? `−${diop().toFixed(1).replace('.', ',')} D` : '';
 L.hidden = mode !== 'hra';
 [...L.children].forEach((i, n) => i.classList.toggle('x', n >= lives));
}
function start(m) {
 mode = m; play = true; score = 0; lives = 3; balls = []; pops = []; spawn = .3; smudge = 0; px = W / 2; keys = {};
 $('over').hidden = true; $('stop').hidden = false; stage.classList.add('on'); hud(); cv.focus({ preventScroll: true });
 gl = performance.now(); requestAnimationFrame(loop);
}
function end() {
 play = false;
 if (score > best) { best = score; try { localStorage.setItem('lentika-best', best); } catch (e) {} }
 if (kids()) { overlay(`Výborně, ${kul(score)}!`, 'Chytili jste je všechny do brýlí. Zahrajeme si znovu?', [['Hrát znovu', () => start('deti')], ['Zpět', menu, 'lite']]); return; }
 overlay(`Konec hry: ${kul(score)}`, `Došli jste na −${diop().toFixed(1).replace('.', ',')} dioptrie. Jen ve hře, skutečné dioptrie změří lékař nebo optik.`,
  [['Hrát znovu', () => start('hra')], ['Test zraku', testIntro, 'alt'], ['Zpět', menu, 'lite']]);
}
$('stop').addEventListener('click', () => { if (mode === 'test') menu(); else end(); });

/* --- test zraku: Landoltův kroužek --- */
function testIntro() {
 mode = 'test'; T = { eye: 0, lvl: 0, ok: 0, bad: 0, res: [-1, -1], dir: 0, pop: 0, pv: 0 };
 eyeIntro();
}
function eyeIntro() {
 play = false; draw();
 const cover = T.eye ? 'pravé' : 'levé';
 overlay(T.eye ? 'Teď levé oko' : 'Pravé oko',
  `Sedněte si asi metr od obrazovky a dlaní si zakryjte ${cover} oko. Určete, kam míří mezera v kroužku, tlačítkem nebo šipkou na klávesnici. Když si nejste jistí, dejte Nevím.`,
  [['Začít', () => { T.lvl = 0; T.ok = 0; T.bad = 0; play = true; $('over').hidden = true; $('ans').hidden = false; $('stop').hidden = false; stage.classList.add('on'); trial(); cv.focus({ preventScroll: true }); gl = performance.now(); requestAnimationFrame(loop); }], ['Zpět', menu, 'lite']]);
}
function trial() { T.dir = Math.floor(Math.random() * 4); T.pop = 0; T.pv = 0; hud(); }
function answer(d) {
 if (mode !== 'test' || !play) return;
 if (d === T.dir) T.ok++; else T.bad++;
 if (T.ok >= 2) { T.res[T.eye] = T.lvl; T.lvl++; T.ok = 0; T.bad = 0; }
 if (T.bad >= 2 || T.lvl >= GAPS.length) {
  if (T.eye === 0) { T.eye = 1; eyeIntro(); return; }
  return result();
 }
 trial();
}
function verdict(n) { return n >= 8 ? 'drobné kroužky jste rozeznali dobře' : n >= 5 ? 'nejmenší kroužky vám utekly' : n >= 1 ? 'už střední kroužky dělaly potíže' : 'potíže už s největšími kroužky'; }
function result() {
 play = false; draw();
 const [r, l] = T.res.map(v => v + 1), worst = Math.min(r, l);
 const tip = worst >= 8 ? 'Pravidelnou kontrolu zraku přesto doporučujeme.' : 'Doporučujeme objednat se na vyšetření zraku.';
 overlay('Výsledek orientačního testu',
  `<span class="res"><span><b>${r}/10</b>pravé oko</span><span><b>${l}/10</b>levé oko</span></span>Pravé oko: ${verdict(r)}. Levé oko: ${verdict(l)}${Math.abs(r - l) >= 3 ? ', mezi očima je výrazný rozdíl' : ''}. ${tip}<small>Jen orientační, nejde o vyšetření ani diagnózu. Výsledek se nemusí shodovat se skutečnou oční vadou. Ovlivní ho displej, vzdálenost i světlo.</small>`,
  [['Objednat se', () => { location.href = 'ordinace.html#objednani'; }], ['Zkusit znovu', testIntro, 'alt'], ['Zpět', menu, 'lite']]);
}
$('ans').addEventListener('click', e => { const b = e.target.closest('button'); if (b) answer(+b.dataset.d); });

/* --- ovládání: myš, prst a šipky (fungují, kdykoli je hra na obrazovce) --- */
cv.addEventListener('pointermove', e => { if (play && mode !== 'test') { px = e.offsetX; vel = 0; } });
cv.addEventListener('pointerdown', e => { if (play && mode !== 'test') { px = e.offsetX; vel = 0; } });
const KD = { ArrowRight: 0, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 3 };
addEventListener('keydown', e => {
 if (!play || !(inView || stage.contains(document.activeElement))) return;
 if (e.target.closest && e.target.closest('input,textarea,select')) return;
 if (e.key === 'Escape') { if (mode === 'test') menu(); else end(); e.preventDefault(); return; }
 if (mode === 'test') { if (e.key in KD) { if (!e.repeat) answer(KD[e.key]); e.preventDefault(); } return; }
 if (e.key in KD || e.key === ' ') e.preventDefault(); // šipky ani mezerník během hry neposouvají stránku
 if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'd') keys[{ a: 'ArrowLeft', d: 'ArrowRight' }[e.key] || e.key] = true;
});
addEventListener('keyup', e => { keys[{ a: 'ArrowLeft', d: 'ArrowRight' }[e.key] || e.key] = false; });
addEventListener('blur', () => { keys = {}; });
// mimo hru: Enter nebo mezerník na plátně spustí první volbu v nabídce
cv.addEventListener('keydown', e => { if (!play && (e.key === 'Enter' || e.key === ' ')) { $('obtns').firstElementChild?.click(); e.preventDefault(); } });

let vel = 0;
function loop(t) {
 if (!play) return;
 const dt = Math.min(.05, (t - gl) / 1000); gl = t;
 if (mode === 'test') { T.pv += (-300 * (T.pop - 1) - 12 * T.pv) * dt; T.pop += T.pv * dt; }
 else update(dt);
 draw();
 requestAnimationFrame(loop);
}
function update(dt) {
 const R = LR(), gy = H - R - 26, k = kids(), sp = k ? .55 : 1 + score * .035;
 // šipky: plynulý rozjezd i dobrzdění
 const dir = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), top = W * (k ? .75 : 1.05);
 vel += ((dir * top) - vel) * Math.min(1, dt * (dir ? 9 : 14));
 px += vel * dt;
 px = Math.max(R * 2.8, Math.min(W - R * 2.8, px));
 spawn -= dt;
 if (spawn <= 0) {
  const grey = !k && score > 2 && Math.random() < .2, r = k ? rnd(17, 23) : rnd(9, 13);
  balls.push({ x: rnd(r + 10, W - r - 10), y: -r, vy: rnd(70, 110) * sp, vx: rnd(-20, 20) * (k ? .5 : 1), r, c: grey ? '#8b9599' : COLS[Math.floor(Math.random() * 4)], grey, s: 0, sv: 0 });
  spawn = k ? rnd(1.1, 1.8) : Math.max(.42, 1.15 - score * .025) * rnd(.7, 1.2);
 }
 smudge = Math.max(0, smudge - dt);
 const o = 1.22 * R;
 for (const b of balls) {
  b.vy = Math.min(b.vy + (k && b.floor ? 900 : 60) * dt, k ? 260 : 420 * sp); b.y += b.vy * dt; b.x += b.vx * dt;
  if (b.x < b.r || b.x > W - b.r) b.vx *= -1;
  b.sv += (-420 * b.s - 9 * b.sv) * dt; b.s += b.sv * dt;
  for (const lx of [px - o, px + o]) {
   const ex = (b.x - lx) / (R * 1.08), ey = (b.y - gy - R * .1) / (R * .9);
   if (!b.done && !b.floor && ex * ex + ey * ey < 1) {
    b.done = true;
    if (b.grey) smudge = 2.6; else { score++; hud(); }
    pops.push({ x: lx, y: gy, c: b.c, r: b.r, t: 0, s: 0, sv: 9, grey: b.grey });
   }
  }
  // dno: v dětském režimu kulička odskočí jako želé a zmizí, ve hře se ztrácí život
  if (!b.done && b.y + b.r >= H) {
   if (k) { b.y = H - b.r; b.sv += b.vy / 60; b.vy = -b.vy * .45; b.floor = (b.floor || 0) + 1; if (b.floor > 3) b.done = true; }
   else if (b.y - b.r > H) { b.done = true; if (!b.grey) { lives--; hud(); if (lives <= 0) end(); } }
  }
 }
 balls = balls.filter(b => !b.done);
 for (const p of pops) { p.t += dt; p.sv += (-420 * p.s - 10 * p.sv) * dt; p.s += p.sv * dt; }
 pops = pops.filter(p => p.t < .7);
}
function blurText(text, x, y, sz, blur, alpha) {
 ctx.save(); ctx.font = `600 ${sz}px "Baloo 2", Nunito, sans-serif`; ctx.textAlign = 'center';
 ctx.fillStyle = `rgba(0,58,80,${alpha})`;
 if (blur > 0) { ctx.shadowColor = `rgba(0,58,80,${alpha})`; ctx.shadowBlur = blur * 2 * dpr; ctx.shadowOffsetX = 10000 * dpr; ctx.fillText(text, x - 10000, y); }
 else ctx.fillText(text, x, y);
 ctx.restore();
}
function chart(blur) {
 const base = Math.min(H * .2, W * .16);
 LETTERS.forEach((l, i) => blurText(l.split(' ').join('  '), W / 2, H * .2 + i * base * .75 * (1 - i * .08), base * (1 - i * .17), blur, blur ? .35 : .85));
}
function ball(b, sharp, blur) {
 let sy = 1 + Math.min(.35, Math.max(0, b.vy) / 900) - b.s * .5; sy = Math.max(.55, sy); const sx = 1 / sy;
 if (sharp) { ctx.save(); ctx.translate(b.x, b.y + b.r); ctx.scale(sx, sy); ctx.beginPath(); ctx.arc(0, -b.r, b.r, 0, 7); ctx.fillStyle = b.c; ctx.fill(); ctx.restore(); return; }
 const rr = b.r + blur, g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, rr);
 g.addColorStop(0, b.c + 'cc'); g.addColorStop(b.r / rr * .6, b.c + '88'); g.addColorStop(1, b.c + '00');
 ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(b.x, b.y, rr * sx, rr * sy, 0, 0, 7); ctx.fill();
}
function ring() {
 const g = GAPS[T.lvl], rad = 2 * g, ha = Math.asin(.5 / 2) * 1.02, a = T.dir * Math.PI / 2, sc = Math.max(0, T.pop);
 ctx.save(); ctx.translate(W / 2, H * .44); ctx.scale(sc, sc);
 ctx.strokeStyle = '#003A50'; ctx.lineWidth = g; ctx.beginPath(); ctx.arc(0, 0, rad, a + ha, a - ha + Math.PI * 2); ctx.stroke();
 ctx.restore();
}
function draw() {
 ctx.clearRect(0, 0, W, H);
 if (mode === 'test') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); if (play && T) ring(); return; }
 const R = LR(), gy = H - R - 26, bl = kids() ? 3 : blurPx(), g = geo(R);
 ctx.fillStyle = '#eef7fd'; ctx.fillRect(0, 0, W, H);
 chart(bl * 1.6);
 for (const b of balls) ball(b, false, bl);
 // skrz skla je svět ostrý
 ctx.save(); ctx.translate(px, gy); ctx.clip(g.lenses); ctx.translate(-px, -gy);
 ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
 if (smudge > 0) { chart(bl * 2.2); for (const b of balls) ball(b, false, bl * 1.6); ctx.fillStyle = `rgba(139,149,153,${.25 + smudge * .1})`; ctx.fillRect(0, 0, W, H); }
 else { chart(0); for (const b of balls) ball(b, true, 0); }
 ctx.translate(px, gy); ctx.fillStyle = 'rgba(104,167,221,.08)'; ctx.fill(g.lenses); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fill(g.glare);
 ctx.restore();
 // obruba
 ctx.save(); ctx.translate(px, gy); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
 ctx.strokeStyle = '#003A50'; ctx.lineWidth = g.S.w;
 ctx.stroke(g.temples); ctx.stroke(g.lenses); ctx.stroke(g.bridge);
 ctx.save(); ctx.translate(0, -g.S.w * .22); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = g.S.w * .25; ctx.stroke(g.lenses); ctx.restore();
 ctx.fillStyle = '#C3007A'; for (const h of g.S.hinges) { ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 7); ctx.fill(); }
 ctx.fillStyle = 'rgba(0,58,80,.25)'; for (const p of g.S.pads) { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, 7); ctx.fill(); }
 ctx.restore();
 for (const p of pops) {
  const sy = Math.max(.45, 1 - p.s * .06), sx = 1 / sy, a = 1 - p.t / .7;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y + p.r); ctx.scale(sx, sy); ctx.beginPath(); ctx.arc(0, -p.r, p.r, 0, 7); ctx.fillStyle = p.c; ctx.fill(); ctx.restore();
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.grey ? '#5d6a70' : '#003A50'; ctx.font = '600 20px "Baloo 2", Nunito, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(p.grey ? 'šmouha!' : kids() ? 'Super!' : '+1', p.x, p.y - R - 10 - p.t * 40); ctx.restore();
 }
}
menu();
}
}
