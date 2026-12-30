// Navigatie per dag. Volgt de gekozen data en accommodaties van de hoofdpagina (zelfde opslag of gedeelde link).
// q = wat Google Maps krijgt (29-12-2026), a = adres dat op de pagina staat.
{
const SPOT = Object.fromEntries(Object.entries(T.stops).map(([k, s]) => [k, [s.q, s.a]])); SPOT.tas = ['Tashkent International Airport', 'Luchthaven Tashkent'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D = (s) => new Date(s + 'T12:00:00');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const S = {dep:'2027-04-14', ret:'2027-04-21', stays:{}};
try {
  const h = location.hash, o = h.startsWith('#t=') ? JSON.parse(atob(h.slice(3).replace(/-/g,'+').replace(/_/g,'/'))) : JSON.parse(localStorage.getItem('uzbekistan27'));
  const ok = (x) => /^2027-0[4-6]-[0-3]\d$/.test(x);
  if (o && ok(o.dep) && ok(o.ret) && o.ret > o.dep) { S.dep = o.dep; S.ret = o.ret; }
  if (o && o.stays) for (const k in T.bedName) if (+o.stays[k] === 1) S.stays[k] = 1;
} catch (e) { /* standaardreis */ }
const nights = Math.round((D(S.ret) - D(S.dep)) / 864e5), full = Math.min(7, Math.max(5, nights - 1));
const stay = (b) => {
  const o = STAYS.filter((s) => s.stop === b.replace(/b$/, '')).sort((a, z) => (z.pick === 'top') - (a.pick === 'top'));
  const s = o[S.stays[b] || 0] || o[0];
  return {n:s.name, a:s.adres || T.bedName[b], q:s.q || `${s.lat},${s.lng}`, bed:true};
};
const spot = (id) => { const [q, a] = SPOT[id]; return {n:T.names[id], a:a || q, q}; };
const legs = [{h:'Aankomst', t:'Naar de accommodatie', date:S.dep, p:[stay('tashkent2')]},
  ...T.variants[full].map((k, i) => { const d = T.days[k]; return {h:`Dag ${i + 1}`, t:d.t, date:add(S.dep, i + 1), walk:!d.h, p:[...d.stops.map(spot), stay(d.bed)]}; }),
  {h:'Vertrek', t:'Naar de luchthaven', date:S.ret, p:[spot('tas')]}];
const maps = (l) => { const p = l.p.map((x) => encodeURIComponent(x.q)), w = p.slice(0, -1); return `https://www.google.com/maps/dir/?api=1&travelmode=${l.walk ? 'walking' : 'driving'}&destination=${p[p.length - 1]}${w.length ? '&waypoints=' + w.join('%7C') : ''}`; };
const today = iso(new Date()), box = document.getElementById('legs');
box.innerHTML = legs.map((l, i) => `<article class="leg${l.date === today ? ' on' : ''}"><header><span>${l.h}</span><span>${D(l.date).toLocaleDateString('nl-NL', {weekday:'long', day:'numeric', month:'long'})}</span></header><h2>${esc(l.t)}</h2>
  <ol>${l.p.map((x, j) => `<li><a href="${esc(maps({p:[x], walk:l.walk}))}" target="_blank" rel="noopener"><b>${esc(x.n)}</b><small>${esc(x.a)}</small></a><button type="button" data-i="${i}" data-j="${j}" aria-label="Kopieer ${esc(x.n)}">Kopieer</button></li>`).join('')}</ol>
  <div class="go"><a class="btn" href="${esc(maps(l))}" target="_blank" rel="noopener">Open in Google Maps</a>${l.p.length > 1 ? `<button type="button" class="all" data-i="${i}">Kopieer hele dag</button>` : ''}</div></article>`).join('');
const copy = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; }
};
box.onclick = async (e) => {
  const b = e.target.closest('button'); if (!b) return; const l = legs[b.dataset.i], old = b.dataset.t || (b.dataset.t = b.textContent);
  b.textContent = await copy(b.dataset.j ? l.p[b.dataset.j].q : maps(l)) ? 'Gekopieerd' : 'Lukt niet'; clearTimeout(b._t); b._t = setTimeout(() => { b.textContent = old; }, 1600);
};
const on = box.querySelector('.on'); if (on) on.scrollIntoView({block:'start'});
}
