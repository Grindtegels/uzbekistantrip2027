{
const $ = (s) => document.getElementById(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = (n) => '€' + Math.round(n).toLocaleString('nl-NL');
const D = (s) => new Date(s + 'T12:00:00');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const day = (s, o = {weekday:'long',day:'numeric',month:'long'}) => D(s).toLocaleDateString('nl-NL', o);
const short = (s) => day(s, {day:'numeric',month:'short'}).replace('.','');
window.PH = (id) => PHOTOS.filter((p) => p.id === id || p.id.replace(/-\d+$/,'') === id);
document.querySelectorAll('.c,.mqx').forEach((e) => { e.innerHTML = FX.cross(); });

/* ---- toestand ---- */
const KEY = 'uzbekistan27';
const thumb = window.thumb = (f) => window.THUMBS ? f.replace("img/", "img/t/") : f;
const S = {dep:'2027-04-14', ret:'2027-04-21', d:true, may:true, ap:null, auto:null, stays:{}, acts:[], food:27, use:10, fuel:1.33, ground:null, fare:null};
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.dep) Object.assign(S, o, {may:true}); } catch (e) { /* geen opslag */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* geen opslag */ } };
/* gedeelde link: alleen herkende, geldige waarden overnemen */
const pack = () => btoa(JSON.stringify({dep:S.dep, ret:S.ret, d:S.d, may:S.may, ap:S.ap, auto:S.auto, stays:S.stays, acts:S.acts, food:S.food, use:S.use, fuel:S.fuel, ground:S.ground, fare:S.fare})).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
if ($('navb')) $('navb').onclick = (e) => { e.currentTarget.href = 'navigatie.html#t=' + pack(); };
if (location.hash.startsWith('#t=')) {
  try {
    const o = JSON.parse(atob(location.hash.slice(3).replace(/-/g,'+').replace(/_/g,'/'))), dt = (x) => /^2027-0[4-6]-[0-3]\d$/.test(x), num = (x) => typeof x === 'number' && x >= 0 && x < 1e5;
    if (dt(o.dep) && dt(o.ret)) { S.dep = o.dep; S.ret = o.ret; }
    S.d = !!o.d; S.ap = Object.hasOwn(T.airports, o.ap) ? o.ap : null;
    if (CARS.some((c) => c.model === o.auto)) S.auto = o.auto;
    S.stays = {}; for (const k in T.bedName) if (o.stays && o.stays[k] === 1) S.stays[k] = 1;
    if (Array.isArray(o.acts)) S.acts = o.acts.filter((x) => typeof x === 'string' && /^[\w-]+$/.test(x));
    for (const k of ['food','use','fuel']) if (num(o[k])) S[k] = o[k];
    for (const k of ['ground','fare']) S[k] = num(o[k]) ? o[k] : null;
  } catch (e) { /* ongeldige link */ }
  history.replaceState(null, '', location.pathname);
}

/* ---- vluchten ---- */
const price = (ap, dep, len, d) => { const t = (d ? FLIGHTS.g : FLIGHTS.p)[ap]; const i = diff(FLIGHTS.start, dep); return (t && t[len] && t[len][i]) || 0; };
const blocked = (dep, ret) => dep <= '2027-04-28' && ret >= '2027-04-28' ? 'Kies een terugreis vóór 28 april.' : S.may && dep <= '2027-05-02' && ret >= '2027-04-24' ? 'Deze reis valt in de meivakantie.' : '';
// Gecontroleerde vluchttijden gelden alleen zolang de prijs nog dezelfde is als in de laatste meting.
const seen = (ap, dep, ret, d) => { const k = T.checked[[ap, dep, ret, d ? "d" : "n"].join("|")]; return k && k.fare === price(ap, dep, diff(dep, ret), d) ? k : undefined; };
const checked = (ap) => seen(ap, S.dep, S.ret, S.d);
const best = (d, ok = () => true) => {
  let b = null;
  for (const ap in (d ? FLIGHTS.g : FLIGHTS.p)) for (const len of [6,7,8]) for (let i = 0; i < 61; i++) {
    const dep = add(FLIGHTS.start, i), ret = add(dep, len), p = price(ap, dep, len, d);
    if (p && !blocked(dep, ret) && ok(dep, ret) && (!b || p < b.p)) b = {ap, dep, ret, p, d};
  }
  return b;
};
// Zelfde zoekcode als Google Flights zelf maakt: retour, 1 volwassene, 1 trolley, eventueel tijden en maximale reistijd.
function gf(ap, dep, ret, d) {
  const s = (t) => [...t].map((c) => c.charCodeAt(0)), pt = (f, c) => [f,7,8,1,18,3,...s(c)];
  const leg = (dt, a, b) => { const x = [18,10,...s(dt),...(d ? [64,7,72,23,80,8,88,23,96,200,6] : []),...pt(106,a),...pt(114,b)]; return [26,x.length,...x]; };
  const by = [8,28,16,2,...leg(dep,ap,'TAS'),...leg(ret,'TAS',ap),64,1,72,1,106,4,16,1,24,0,112,1,130,1,11,8,255,255,255,255,255,255,255,255,255,1,152,1,1];
  return 'https://www.google.com/travel/flights/search?tfs=' + btoa(String.fromCharCode(...by)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'') + '&hl=nl&gl=NL&curr=EUR';
}
const len = () => diff(S.dep, S.ret);
if (len() === 9) { S.ret = add(S.dep, 8); S.ap = S.fare = null; }
const ranked = () => Object.keys(T.airports).map((ap) => ({ap, p:price(ap, S.dep, len(), S.d)})).sort((a, b) => (a.p || 1e9) - (b.p || 1e9));
const chosen = () => { const r = ranked(); return r.find((x) => x.ap === S.ap && x.p) || (r[0].p ? r[0] : null); };
function fare() {
  const c = chosen(); if (S.fare) return {v:S.fare, note:'jouw eigen prijs', ap:c && c.ap};
  if (!c) return {v:0, note:'nog geen prijs voor deze datums'};
  const k = checked(c.ap); if (k) return {v:k.fare, note:k.by, ap:c.ap};
  return S.d ? {v:c.p, note:'Google Flights, ' + T.airports[c.ap][0], ap:c.ap} : {v:c.p, note:'Google Flights, ' + T.airports[c.ap][0], ap:c.ap};
}
const presets = [
  {l:'Fijnste tijden', f:() => ({ap:'DUS',dep:'2027-04-14',ret:'2027-04-21',d:true,p:price('DUS','2027-04-14',7,true)})},
  {l:'Vanaf Amsterdam', f:() => ({ap:'AMS',dep:'2027-04-14',ret:'2027-04-21',d:false,p:price('AMS','2027-04-14',7,false)})},
  {l:'Goedkoopst overdag', f:() => best(true)},
  {l:'Allergoedkoopst', f:() => best(false)}
];
const flaps = {};
$('board').innerHTML = Object.keys(T.airports).map((ap) => `<div class="fr" data-ap="${ap}"><span class="code">${ap}</span><div><b class="nm"></b><small></small></div><span class="price" data-cells="4" data-align="end"></span><a target="_blank" rel="noopener">Live prijs bekijken</a></div>`).join('');

function flights() {
  const L = len(), why = L < 1 ? 'De terugreis moet na de heenreis liggen.' : blocked(S.dep, S.ret), rows = ranked(), win = chosen();
  $('dep').value = S.dep; $('ret').value = S.ret; $('dayOnly').checked = S.d;
  $('presets').innerHTML = presets.map((p, i) => { const f = p.f(); if (!f) return ''; const k = seen(f.ap, f.dep, f.ret, f.d); return `<button type="button" data-p="${i}" aria-pressed="${f.dep === S.dep && f.ret === S.ret && f.d === S.d}"><span>${p.l}<br><small class="note">${T.airports[f.ap][0]}, ${short(f.dep)} – ${short(f.ret)}</small></span><b>${eur(k ? k.fare : f.p)}</b></button>`; }).join('');
  rows.forEach(({ap, p}, n) => {
    const el = $('board').querySelector(`[data-ap=${ap}]`), k = checked(ap), show = k ? k.fare : p; el.style.order = n;
    el.classList.toggle('win', !!win && win.ap === ap && !!p); el.classList.toggle('none', !p);
    el.querySelector('.nm').textContent = T.airports[ap][0];
    el.querySelector("small").innerHTML = !p ? (S.d && price(ap, S.dep, L) ? "Alleen nachtvlucht" : "Geen prijs") : k ? `<span>${k.out}<i style="font-style:normal">,</i></span> <span>terug ${k.back}</span>` : S.d ? "Overdag" : "Nachtvlucht";
    const pr = el.querySelector('.price'); FX.flap(pr, p ? '€' + show : '–');
    const a = el.querySelector('a'); if (L > 0) a.href = gf(ap, S.dep, S.ret, S.d);
  });
  $('board').style.display = 'flex'; $('board').style.flexDirection = 'column';
  const n = $('flNote'); n.style.color = why ? '#ff9a8f' : '';
  n.textContent = why; n.hidden = !why;
  calendar(L);
}
function calendar(L) {
  const l = Math.min(8, Math.max(6, L)); $('lens').innerHTML = [6,7,8].map((n) => `<button type="button" data-n="${n}" aria-pressed="${n === l}">${n} nachten</button>`).join('');
  const low = {}, vals = [];
  for (let i = 0; i < 61; i++) { const dep = add(FLIGHTS.start, i), ps = Object.keys(T.airports).map((a) => price(a, dep, l, S.d)).filter(Boolean); low[dep] = {p:ps.length ? Math.min(...ps) : 0, x:blocked(dep, add(dep, l))}; if (low[dep].p && !low[dep].x) vals.push(low[dep].p); }
  const lo = Math.min(...vals), hi = Math.max(...vals);
  $('cals').innerHTML = [['2027-04-01',30,'April 2027'],['2027-05-01',31,'Mei 2027']].map(([s, n, t]) => `<div class="cal"><h4>${t}</h4><div>${['ma','di','wo','do','vr','za','zo'].map((x) => `<span>${x}</span>`).join('')}${Array.from({length:n}, (_, i) => { const d = add(s, i), c = low[d], off = !c || !c.p || c.x; return `<button type="button" data-d="${d}" ${i ? '' : `style="grid-column:${(D(d).getDay() + 6) % 7 + 1};--h:${off ? 0 : ((1 - (c.p - lo) / (hi - lo || 1)) ** 2).toFixed(2)}"`} ${i ? `style="--h:${off ? 0 : ((1 - (c.p - lo) / (hi - lo || 1)) ** 2).toFixed(2)}"` : ''} ${off ? 'disabled' : ''} aria-pressed="${d === S.dep}" aria-label="${day(d)}${off ? ', niet beschikbaar' : ', vanaf ' + c.p + ' euro'}"><i>${i + 1}</i><b>${c && c.p ? c.p : ''}</b></button>`; }).join('')}</div></div>`).join('');
}
$('flForm').addEventListener('submit', (e) => e.preventDefault());
$('dep').onchange = (e) => { if (!e.target.value) return; const l = Math.max(1, len()); S.dep = e.target.value; if (S.ret <= S.dep) S.ret = add(S.dep, l); S.ap = S.fare = null; all(); };
$('ret').onchange = (e) => { if (!e.target.value) return; S.ret = e.target.value; S.ap = S.fare = null; all(); };
$('dayOnly').onchange = (e) => { S.d = e.target.checked; S.ap = S.fare = null; all(); };
$('presets').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const f = presets[b.dataset.p].f(); Object.assign(S, {dep:f.dep, ret:f.ret, d:f.d, ap:f.ap, fare:null, ground:null}); all(); };
$('lens').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.ret = add(S.dep, +b.dataset.n); S.ap = S.fare = null; all(); } };
$('cals').onclick = (e) => { const b = e.target.closest('button'); if (b) { const l = Math.min(8, Math.max(6, len())); S.dep = b.dataset.d; S.ret = add(S.dep, l); S.ap = S.fare = null; all(); } };
$('board').onclick = (e) => { const r = e.target.closest('.fr'); if (!r || e.target.closest('a') || r.classList.contains('none')) return; S.ap = r.dataset.ap; S.fare = S.ground = null; all(); };

/* ---- route ---- */
const full = () => Math.min(7, Math.max(5, len() - 1));
const plan = () => T.variants[full()].map((k, i) => ({k, ...T.days[k], date:add(S.dep, i + 1)}));
const nights = () => { const p = plan(); return [{bed:'tashkent2', date:S.dep}, ...p.map((d) => ({bed:d.bed, date:d.date}))]; };
const hm = (h) => { const m = Math.round(h * 60 / 5) * 5; return `${Math.floor(m / 60)} u ${String(m % 60).padStart(2, '0')}`; };
/* Kaartfoto's: [schermbreedte tot, breedte in vw, beeldverhouding van het vak]; sizes rekent mee dat object-fit:cover de foto breder tekent dan het vak. */
const BOX = {stay:[[677, 92, 4 / 3], [1026, 46, 4 / 3], [1376, 31, 4 / 3], [1725, 23, 4 / 3], [0, 19, 4 / 3]], car:[[559, 92, 1.5], [1079, 46, 1.5], [2099, 23, 1.5], [0, 12, 1.5]], act:[[699, 46, 1], [1199, 23, 1], [0, 11.5, .8]]};
const sizes = (p, b) => { const d = (window.DIMS || {})[p.file.slice(4)]; if (!b || !d) return ''; const k = devicePixelRatio > 1 ? Math.sqrt(d[0] / 640) : 1; return ` sizes="${BOX[b].map(([m, w, r]) => `${m ? `(max-width:${m}px) ` : ''}${(w * k * Math.max(1, d[0] / d[1] / r)).toFixed(1)}vw`).join()}" srcset="${esc(p.file.replace('img/', 'img/m/'))} 640w, ${esc(p.file)} ${d[0]}w"`; };
const img = (p, s = "", t, b) => p ? `<img loading="lazy"${b === 'act' ? ' decoding="async"' : ''}${sizes(p, b)} src="${esc(t ? thumb(p.file) : p.file)}" alt="${esc(p.alt)}" style="object-position:${esc(p.focus || '50% 50%')}">` : s;
let shown = '';
function route() {
  const p = plan(), key = p.map((d) => d.k).join() + S.dep; if (key === shown) return; shown = key;
  const km = p.reduce((s, d) => s + (d.h && ROUTES[d.r] ? ROUTES[d.r].km : 0), 0);
  $("routeTitle").textContent = `${p.length} dagen, ${Math.round(km).toLocaleString("nl-NL")} km`;
  $('days').innerHTML = p.map((d, i) => { const R = ROUTES[d.r]; return `<article class="day" data-i="${i}"><header><span>Dag ${i + 1}</span><span>${day(d.date)}</span></header><h3><button type="button" data-go="${i}">${esc(d.t)}</button></h3>
    <div class="facts">${d.h ? `<span><b>${hm(d.h)}</b> rijden</span><span><b>${Math.round(R ? R.km : 0)} km</b></span>` : '<span><b>Te voet</b></span>'}<span><b>${esc(d.start)}</b> weg</span></div>
    <div class="stops">${d.stops.map((s) => { const ph = PH(s)[0]; return `<button type="button" class="stop" data-stop="${s}" data-i="${i}">${img(ph, `<div class="noimg">${FX.cross()}</div>`, true)}<div><b>${esc(T.names[s])}</b></div></button>`; }).join('')}</div>
    <button type="button" class="bed" data-bed="${d.bed}" data-i="${i}"><span>Accommodatie: ${esc(T.bedName[d.bed])}</span><span aria-hidden="true">→</span></button></article>`; }).join('');
  MAP.set(p);
  let base = 0; const pts = [];
  p.forEach((d) => { const R = ROUTES[d.r]; if (!R || !d.h) return; const e = R.elev || []; e.forEach(([k, h], j) => pts.push({d:base + k, h:Math.max(0, h), label:j === e.length - 1 ? T.bedName[d.bed].split(',')[0] : j || base ? undefined : 'Tashkent'})); base += R.km; });
  document.querySelector('.prof').hidden = !pts.length; if (pts.length) FX.elevation($('elev'), pts);
  watch();
}
let io, cur = -1, hush = 0, wait = 0;
function watch() {
  if (io) io.disconnect();
  io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; clearTimeout(wait); wait = setTimeout(() => { if (!MAP.flying && Date.now() > hush) pick(+e.target.dataset.i); }, 220); }), {rootMargin: innerWidth < 861 ? '-70% 0px -20% 0px' : '-45% 0px -45% 0px'});
  document.querySelectorAll('.day').forEach((d) => io.observe(d)); cur = -1;
}
function pick(i) { if (cur === i) return; cur = i; document.querySelectorAll('.day').forEach((d, k) => d.classList.toggle('on', k === i)); $('fly').textContent = `Dag ${i + 1}`; closeCard(); MAP.day(i); }
function closeCard() { $('pcard').hidden = true; }
function card(id, i, stay) {
  hush = Date.now() + 2500; if (i !== cur) pick(i);
  const el = $('pcard'), list = stay ? bedPhotos(id) : PH(id), s = stay && stayOf(id), x = T.stops[id] || {};
  el.innerHTML = `<button type="button" class="x" aria-label="Sluiten">×</button>${list[0] ? `<button type="button" class="ph" aria-label="Foto's bekijken">${img(list[0])}<em>${list.length} foto${list.length > 1 ? "'s" : ''}</em></button>` : ''}<div class="in"><h3>${esc(stay ? (s ? s.name : T.bedName[id]) : T.names[id])}</h3>${stay ? (s ? `<p class="meta">${eur(s.totalEurPerNight || 0)} per nacht samen</p><p>${esc(s.bedrooms)}</p><a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">Foto's op Booking.com</a>` : '<p>Verblijf wordt nog gezocht.</p>') : `<p>${esc(x.t)}</p><p class="meta">${x.m ? `${x.m} min` : ''}${x.fee ? `. ${esc(x.fee)}` : ''}</p>`}</div>`;
  el.hidden = false; el.querySelector('.x').onclick = closeCard; const b = el.querySelector('.ph'); if (b) b.onclick = () => FX.gallery(list, 0);
  MAP.focus(id, stay);
}
$('days').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go) { cur = -1; pick(+b.dataset.go); } else if (b.dataset.stop) card(b.dataset.stop, +b.dataset.i); else if (b.dataset.bed) card(b.dataset.bed, +b.dataset.i, true);
};
$('fly').onclick = () => { if (MAP.flying) return MAP.stop(); const i = Math.max(1, cur); hush = Date.now() + 60000; if (cur !== i) pick(i); closeCard(); $('fly').textContent = 'Stop'; MAP.fly(i, () => { hush = Date.now() + 1200; $('fly').textContent = `Dag ${i + 1}`; }); };
$('all').onclick = () => { closeCard(); cur = -1; document.querySelectorAll('.day').forEach((d) => d.classList.remove('on')); MAP.all(); };

/* ---- slapen ---- */
const opts = (b) => { const o = STAYS.filter((s) => s.stop === b.replace(/b$/, '')).sort((a, z) => (z.pick === 'top') - (a.pick === 'top')); return o; };
const stayOf = (b) => { const o = opts(b); return o[S.stays[b] || 0] || o[0]; };
window.stayOf = stayOf;
const PS = (b) => PH('stay-' + b.replace(/b$/, ''));
const bedPhotos = (b) => { const l = PS(b), alt = (stayOf(b) || {}).pick === "alt"; if (!alt) return l; const a = l[1]; return a ? [a, ...l.filter((p) => p !== a)] : l; };
function stays() {
  const ns = nights(), by = []; ns.forEach((n) => { const f = by.find((x) => x.bed === n.bed); f ? f.dates.push(n.date) : by.push({bed:n.bed, dates:[n.date]}); });
  $('stays').style.setProperty('--n', by.length > 6 ? 4 : by.length);
  $('stays').innerHTML = by.map(({bed, dates}) => { const o = opts(bed), s = stayOf(bed), ph = bedPhotos(bed)[0]; return `<article class="stay" id="bed-${bed}"><button type="button" class="ph" data-ph="${bed}" aria-label="Foto's van de omgeving van ${esc(T.bedName[bed])}">${img(ph, '', 0, 'stay')}${ph ? '<em>Omgeving</em>' : ''}</button><div class="in"><div class="where"><span>${esc((s && s.place) || T.bedName[bed])}</span><span>${dates.map(short).join(' en ')}</span></div>${s ? `<h3>${esc(s.name)}</h3><ul>${s.score ? `<li><span class="score">${String(s.score).replace('.', ',')}</span> ${s.reviews ? `${(+s.reviews).toLocaleString("nl-NL")} reviews` : ''}</li>` : ''}<li>${esc(s.bedrooms)}</li></ul>${o.length > 1 ? `<div class="seg">${o.map((q, i) => `<button type="button" data-bed="${bed}" data-n="${i}" aria-pressed="${q === s}">${i ? 'Alternatief' : 'Onze keuze'}</button>`).join('')}</div>` : ''}<div class="sum"><span>Per nacht</span><b>${s.totalEurPerNight ? eur(s.totalEurPerNight) : '?'}${s.totalEurPerNight ? `<small>p.p. ${eur(s.totalEurPerNight / 3)}</small>` : ''}</b></div><a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">Bekijk op Booking.com</a>` : '<h3>Wordt nog gezocht</h3>'}</div></article>`; }).join('');
}
$('stays').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ph) { const l = bedPhotos(b.dataset.ph); if (l.length) FX.gallery(l, 0); } else { S.stays[b.dataset.bed] = +b.dataset.n; stays(); costs(); save(); MAP.redraw(); } };

/* ---- auto ---- */
const cars = CARS.filter((c) => c.eurPerDay);
const car = () => cars.find((c) => c.model === S.auto) || cars.find((c) => c.recommended) || cars[0];
const carDays = () => full() + (S.d ? 0 : 1);
const carExtra = (c) => (c.eurTotalAllIn || c.eurTotal) - c.eurPerDay * c.days;
const dorst = () => S.use && S.use !== 10 ? S.use : car().use || 10;
const carCost = (c) => c.eurPerDay * carDays() + Math.max(0, carExtra(c));
function autos() {
  $("cars").innerHTML = [...cars].sort((a, b) => carCost(a) - carCost(b)).map((c, i) => `<label class="car"><input type="radio" name="car" id="car${i}" value="${esc(c.model)}" ${c === car() ? "checked" : ""}>${c.photo ? img(c.photo, '', 0, 'car') : ""}<div><b>${esc(c.model || c.exampleCar)}</b><span class="note">${esc([c.year, c.company].filter(Boolean).join(", "))}</span><a href="${esc(c.url)}" target="_blank" rel="noopener">Bekijk</a></div><div class="p">${eur(carCost(c))}<small>${eur(c.eurPerDay)} per dag</small></div></label>`).join("");
}
$('cars').onchange = (e) => { S.auto = e.target.value; costs(); save(); };

/* ---- doen ---- */
const acts = ACTS;
$("acts").innerHTML = acts.map((a) => `<label class="act"><input type="checkbox" id="act-${esc(a.id)}" value="${esc(a.id)}" ${S.acts.includes(a.id) ? "checked" : ""}>${a.photo && a.photo.file ? img(a.photo, '', 0, 'act') : ""}<div class="in"><b>${esc(a.name)}</b><span class="note">${esc(a.stop)}</span><div class="r">${!a.price ? "<strong><small>" + (a.price === 0 ? "Gratis" : "Ter plaatse") + "</small></strong>" : ""}${a.price ? `<strong>${a.approx ? "ca. " : ""}${eur(a.price)}<small> ${esc(a.priceUnit)}</small></strong>` : ""}${a.rating ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">★ ${String(a.rating).replace(".", ",")}${a.reviews ? ` (${(+a.reviews).toLocaleString("nl-NL")})` : ""}</a>` : ""}</div></div></label>`).join("");
$('acts').onchange = (e) => { S.acts = e.target.checked ? [...S.acts, e.target.value] : S.acts.filter((x) => x !== e.target.value); costs(); save(); };

/* ---- kosten ---- */
function costs() {
  const f = fare(), p = plan(), ns = nights(), n = p.length, km = p.reduce((s, d) => s + (d.h && ROUTES[d.r] ? ROUTES[d.r].km : 0), 0) * 1.1;
  const miss = ns.filter((x) => !(stayOf(x.bed) || {}).totalEurPerNight).length;
  const bed = ns.reduce((s, x) => s + ((stayOf(x.bed) || {}).totalEurPerNight || 75), 0), act = acts.filter((a) => S.acts.includes(a.id));
  const L = [
    ['Vluchten', f.v * 3, f.note], ['Accommodaties', bed, `${ns.length} nachten`],
    ['Auto', carCost(car()), `${car().model}, ${carDays()} dagen`],
    ['Benzine', km / 100 * dorst() * S.fuel, `${Math.round(km)} km`],
    ['Activiteiten', act.reduce((s, a) => s + a.price * (/groep/.test(a.priceUnit) ? 1 : 3), 0), ""]
  ];
  const tot = L.reduce((s, x) => s + x[1], 0), O = (i) => 1 - i * .095;
  FX.count($('pp'), tot / 3, eur); $('grp').textContent = `${eur(tot)} voor jullie drieën samen`;
  $('bar').innerHTML = L.map((x, i) => `<i title="${esc(x[0])}" style="flex:${Math.max(0, x[1]).toFixed(1)} 0 0;opacity:${O(i)}"></i>`).join('');
  $('lines').innerHTML = L.map((x, i) => `<div><i style="opacity:${O(i)}"></i><span>${esc(x[0])}<small>${esc(x[2])}</small></span><em>${eur(x[1])} samen</em><b>${eur(x[1] / 3)}</b></div>`).join('');
  $('topTotal').textContent = f.v ? `${eur(tot / 3)} p.p.` : 'Kosten';
  $('strip').innerHTML = [['Vlucht per persoon', f.v ? eur(f.v) : '–'], ['Nachten van huis', len()], ['Kilometers', Math.round(km / 1.1).toLocaleString('nl-NL')], ['Totaal per persoon', f.v ? eur(tot / 3) : '–']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  $('a-fare').placeholder = f.v;
  $('rijden').hidden = full() !== 6; $('rijden').innerHTML = [['Zelf rijden','Auto en benzine',(L[2][1] + L[3][1]) / 3], ...T.gids].map(([a, b, p, u]) => `<div><span>${u ? `<a href="${u}" target="_blank" rel="noopener">${a}</a>` : a}<small>${b}</small></span><b>${u && p < 1000 ? 'ca. ' : ''}${eur(p)} p.p.</b></div>`).join('');
}
$('assume').innerHTML = [['fare','Eigen vluchtprijs p.p.',''],['use','Verbruik, liter per 100 km',S.use],['fuel','Benzine per liter',S.fuel]].map(([k, l, v]) => `<label>${l}<input type="number" id="a-${k}" min="0" step="any" inputmode="decimal" value="${S[k] ?? v}"></label>`).join('');
$('assume').oninput = (e) => { const k = e.target.id.slice(2), v = parseFloat(e.target.value); S[k] = v >= 0 ? v : (k === 'fare' || k === 'ground' ? null : {food:27,use:10,fuel:1.33}[k]); costs(); save(); };

/* ---- extra ---- */
$('share').onclick = async () => {
  const url = location.origin + location.pathname + '#t=' + pack(), m = $('shareMsg');
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({title:'Uzbekistan Trip 2027', url}); } catch (e) { /* geannuleerd */ } return; }
  try { await navigator.clipboard.writeText(url); m.textContent = 'Link gekopieerd, met al jouw keuzes erin.'; } catch (e) { prompt('Kopieer deze link', url); }
};
const li = (a, f) => `<ul>${a.map((x) => `<li>${f(x)}</li>`).join('')}</ul>`, gm = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`, op = (x, p) => `<a href="${esc(gm(x.maps || x.name + ', ' + p))}" target="_blank" rel="noopener">${esc(x.name)}</a>${esc(p)}`;
$("tri").innerHTML = `<div><h3>Eten</h3>${li(ADVICE.foodStops, (x) => op(x, x.place))}</div><div><h3>Verborgen plekken</h3>${li(ADVICE.hiddenGems.filter(Boolean), (x) => op(x, x.town))}</div>`;
$('know').innerHTML = KNOW.map((k) => `<details><summary>${esc(k.topic)}</summary><p>${esc(k.text)}</p></details>`).join('');

/* ---- alles ---- */
function all() {
  flights(); route(); stays(); autos(); costs(); save();
  $('countdown').textContent = Math.max(0, diff(iso(new Date()), S.dep)) + ' dagen'; $('heroDates').textContent = `${short(S.dep)} – ${short(S.ret)} 2027`;
}
MAP.init(card); all();
FX.progress($('progress')); document.querySelectorAll('#mq .mqx').forEach((e) => { e.innerHTML = FX.cross(); }); FX.marquee($('mq')); FX.parallax($('heroStage'), .12);
const nav = [...document.querySelectorAll('.top nav a')];
const spy = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) nav.forEach((a) => a.classList.toggle('on', a.hash === '#' + e.target.id)); }), {rootMargin:'-45% 0px -50% 0px'});
nav.forEach((a) => { const t = document.querySelector(a.hash); if (t) spy.observe(t); });
}
