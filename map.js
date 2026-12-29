// 3D-kaart van Oezbekistan met echt reliëf. window.MAP = {init, set, redraw, day, all, fly, focus, stop}
// Eén vast model; er wordt alleen getekend als er iets beweegt.
window.MAP = (() => {
  const K = .00011, VOET = -.26; // hoogteschaal en onderkant van het model
  const AX = 42956, AY = 23416, W = 3133, H = 2059, DX = 10, DZ = 10 * H / W;
  const small = matchMedia('(max-width:860px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const place = (id) => PLACES.find((p) => p.id === id);
  let draad, T3, R, S, cam, el, cv, lab, ok = false, want = -1, days = [], pins = [], active = -1, onPin, A, gw, gh, tubes = [], rad, raf = 0, flyRaf = 0, dot = null, last = 0;
  const V = {t:.02, p:.9, d:14, x:0, z:.1}, to = {...V};

  // plaats op aarde -> plek op het model
  const uv = (lng, lat) => { const r = lat * Math.PI / 180; return [((lng + 180) / 360 * 65536 - AX) / W, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 65536 - AY) / H]; };
  const xz = (c) => { const [u, v] = uv(c[0], c[1]); return [(u - .5) * DX, (v - .5) * DZ]; };
  const high = (x, z) => {
    const a = cl((x / DX + .5) * gw - .5, 0, gw - 1.001), b = cl((z / DZ + .5) * gh - .5, 0, gh - 1.001), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * gw + i;
    return ((A[k] * (1 - f) + A[k+1] * f) * (1 - g) + (A[k+gw] * (1 - f) + A[k+gw+1] * f) * g) * K;
  };

  // De kaart pas starten als hij bijna in beeld komt, of als de pagina klaar is en er even niet gescrold wordt.
  function init(cb) {
    onPin = cb; el = document.getElementById('map');
    let begun = false, rust = 0;
    const fout = (t) => { document.getElementById('mapMsg').textContent = t; };
    const begin = () => {
      if (begun) return; begun = true; near.disconnect(); clearTimeout(rust); removeEventListener('scroll', wacht);
      const s = document.createElement('script'); s.src = document.getElementById('mapjs').href;
      s.onerror = () => fout('De kaart kon niet laden. Ververs de pagina.');
      s.onload = () => { const im = new Image(); im.onerror = s.onerror; const verf = new Image(); let n = 0; verf.onerror = s.onerror;
        im.onload = verf.onload = () => { if (++n < 2) return; try { start(im, verf); } catch (e) { console.warn(e); fout('Deze browser kan de 3D-kaart niet tonen.'); } }; im.src = document.getElementById('mapdata').href; verf.src = document.getElementById('mapverf').href; };
      document.head.append(s);
    };
    const wacht = () => { clearTimeout(rust); rust = setTimeout(begin, 1200); };
    const near = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) begin(); }, {rootMargin:'150% 0px'});
    near.observe(el);
    const klaar = () => { if (!begun) { addEventListener('scroll', wacht, {passive:true}); wacht(); } };
    document.readyState === 'complete' ? klaar() : addEventListener('load', klaar, {once:true});
  }

  function start(im, verf) {
    T3 = THREE; T3.ColorManagement.enabled = false;
    cv = document.createElement('canvas'); lab = document.createElement('div'); lab.className = 'pins'; el.append(cv, lab); el.insertAdjacentHTML('beforeend', '<svg class="draad" aria-hidden="true"><path/></svg>'); draad = el.lastChild.firstChild; el.append(lab);
    R = new T3.WebGLRenderer({canvas:cv, antialias:true, powerPreference:'high-performance'});
    R.outputColorSpace = T3.LinearSRGBColorSpace; R.setPixelRatio(Math.min(devicePixelRatio, small.matches ? 1.75 : 2));
    cam = new T3.PerspectiveCamera(30, 1, .1, 80); rad = {value:.0014};
    S = new T3.Scene(); S.background = new T3.Color(0x0a0e10);
    model(im, verf); knoppen(); bediening();
    new ResizeObserver(maat).observe(el); maat();
    ok = true; document.getElementById('mapMsg').hidden = true; draw(); want >= 0 ? day(want) : all(); Object.assign(V, to); kick();
  }

  function model(im, verf) {
    gw = im.naturalWidth; gh = im.naturalHeight;
    const c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d', {willReadFrequently:true});
    x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, gw, gh).data, ruw = new Float32Array(gw * gh); A = new Float32Array(gw * gh);
    for (let i = 0; i < ruw.length; i++) ruw[i] = (d[i*4] * 256 + d[i*4+1]) * 10;
    for (let r = 0; r < gh; r++) for (let s = 0; s < gw; s++) { // heel licht gladstrijken
      const a = Math.max(0, s - 1), b = Math.min(gw - 1, s + 1), o = Math.max(0, r - 1) * gw, m = r * gw, u = Math.min(gh - 1, r + 1) * gw;
      A[m+s] = (4 * ruw[m+s] + 2 * (ruw[m+a] + ruw[m+b] + ruw[o+s] + ruw[u+s]) + ruw[o+a] + ruw[o+b] + ruw[u+a] + ruw[u+b]) / 16;
    }
    // vorm van het land als masker
    const rings = (BORDER.geometry.type === 'Polygon' ? [BORDER.geometry.coordinates[0]] : BORDER.geometry.coordinates.map((p) => p[0])).map((r) => r.map((p) => uv(p[0], p[1])));
    const mc = document.createElement('canvas'), mw = mc.width = 2048, mh = mc.height = 1346, y = mc.getContext('2d', {willReadFrequently:true}); y.fillRect(0, 0, mw, mh); y.fillStyle = '#fff';
    y.beginPath(); rings.forEach((r) => { r.forEach(([u, v], i) => y[i ? 'lineTo' : 'moveTo'](u * mw, v * mh)); y.closePath(); }); y.fill();
    const md = y.getImageData(0, 0, mw, mh).data, land = (u, v) => md[((cl(v * mh | 0, 0, mh - 1)) * mw + cl(u * mw | 0, 0, mw - 1)) * 4] > 100;
    const tex = (b) => { const t = new T3.Texture(b); t.flipY = false; t.anisotropy = 8; t.needsUpdate = true; return t; };
    // het landschap
    const nx = small.matches ? 560 : 860, ny = Math.round(nx * H / W), p = new Float32Array((nx + 1) * (ny + 1) * 3), q = new Float32Array((nx + 1) * (ny + 1) * 2), ix = [];
    for (let r = 0, k = 0; r <= ny; r++) for (let s = 0; s <= nx; s++, k++) { const u = s / nx, v = r / ny, X = (u - .5) * DX, Z = (v - .5) * DZ; p[k*3] = X; p[k*3+1] = high(X, Z); p[k*3+2] = Z; q[k*2] = u; q[k*2+1] = v; }
    for (let r = 0; r < ny; r++) for (let s = 0; s < nx; s++) {
      let raak = false; for (let b = -1; b <= 2 && !raak; b++) for (let a = -1; a <= 2; a++) if (land((s + a) / nx, (r + b) / ny)) { raak = true; break; }
      if (raak) { const a = r * (nx + 1) + s, b = a + nx + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('uv', new T3.BufferAttribute(q, 2)); g.setIndex(ix);
    S.add(new T3.Mesh(g, new T3.ShaderMaterial({side:T3.DoubleSide, uniforms:{t:{value:tex(verf)}, m:{value:tex(mc)}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;uniform sampler2D t,m;void main(){if(texture2D(m,u).r<.5)discard;gl_FragColor=vec4(texture2D(t,u).rgb,1.);}'})));
    // de rand van het model
    const w = [], wc = [], boven = [10, 118, 142], onder = [4, 32, 40];
    rings.forEach((r) => {
      let ar = 0; for (let i = 1; i < r.length; i++) ar += r[i-1][0] * r[i][1] - r[i][0] * r[i-1][1];
      const pt = r.map(([u, v]) => { const X = (u - .5) * DX, Z = (v - .5) * DZ; return [X, high(X, Z), Z]; });
      for (let i = 1; i < pt.length; i++) {
        const [a, ha, b] = pt[i-1], [e, he, f] = pt[i], l = Math.hypot(e - a, f - b) || 1, s = ar > 0 ? 1 : -1, z = .62 + .38 * (-(f - b) / l * s * .8 - (e - a) / l * s * .3);
        w.push(a, ha, b, a, VOET, b, e, he, f, e, he, f, a, VOET, b, e, VOET, f); [boven, onder, boven, boven, onder, onder].forEach((k) => wc.push(k[0] / 255 * z, k[1] / 255 * z, k[2] / 255 * z));
      }
      S.add(new T3.LineLoop(new T3.BufferGeometry().setFromPoints(pt.map((k) => new T3.Vector3(k[0], k[1] + .004, k[2]))), new T3.LineBasicMaterial({color:0x9adbe6, transparent:true, opacity:.6})));
    });
    const wg = new T3.BufferGeometry(); wg.setAttribute('position', new T3.Float32BufferAttribute(w, 3)); wg.setAttribute('color', new T3.Float32BufferAttribute(wc, 3)); S.add(new T3.Mesh(wg, new T3.MeshBasicMaterial({vertexColors:true, side:T3.DoubleSide})));
    model.rand = rings[0].filter((_, i) => i % 12 === 0).map(([u, v]) => { const a = (u - .5) * DX, b = (v - .5) * DZ; return [a, high(a, b), b]; });
  }

  // route: overal even dik op het scherm, hoe ver je ook inzoomt
  const lijnen = new Map();
  function lijn(key) {
    if (lijnen.has(key)) return lijnen.get(key);
    let l = null; const pts = [];
    ROUTES[key].coords.forEach((c) => { const [x, z] = xz(c), p = new T3.Vector3(x, 0, z); if (l && l.distanceTo(p) < .02) return; l = p; pts.push(p); });
    if (pts.length < 2) pts.push(pts[0].clone().add(new T3.Vector3(.02, 0, .02)));
    const n = cl(pts.length * 4, 12, 900), q = new T3.CatmullRomCurve3(pts).getPoints(n);
    q.forEach((p) => { p.y = .02 + Math.max(...[[0,0],[.02,0],[-.02,0],[0,.02],[0,-.02]].map(([a, b]) => high(p.x + a, p.z + b))); });
    for (let s = 0; s < 2; s++) for (let k = 1; k < q.length - 1; k++) q[k].y = Math.max(q[k].y, (q[k-1].y + q[k+1].y) / 2);
    const g = new T3.TubeGeometry(new T3.CatmullRomCurve3(q), n, 1e-5, 6);
    const mat = (o, dt) => new T3.ShaderMaterial({transparent:true, depthTest:dt, uniforms:{c:{value:new T3.Color(0xffffff)}, o:{value:o}, r:rad},
      vertexShader:'uniform float r;void main(){vec4 p=modelViewMatrix*vec4(position,1.);p=modelViewMatrix*vec4(position+normal*r*-p.z,1.);p.z+=.03;gl_Position=projectionMatrix*p;}', fragmentShader:'uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c,o);}'});
    const o = {q, m:new T3.Mesh(g, mat(1, true)), door:new T3.Mesh(g, mat(.28, false))}; lijnen.set(key, o); return o;
  }

  function set(list) { days = list; want = -1; active = -1; if (ok) { draw(); all(); } }
  function draw() {
    tubes.forEach((t) => S.remove(t.m, t.door)); tubes = days.map((d) => ROUTES[d.r] ? lijn(d.r) : null).filter((t, i, a) => t && a.indexOf(t) === i); tubes.forEach((t) => S.add(t.m, t.door));
    lab.innerHTML = ''; pins = []; const seen = new Set();
    const pin = (id, i, stay) => {
      const s = stay && window.stayOf(id), p = s && s.lat ? s : place(stay ? id : id);
      if (!p || seen.has(id + !!stay)) return; seen.add(id + !!stay);
      const b = document.createElement('button'), name = stay ? T.bedName[id].split(',')[0] : T.names[id]; b.type = 'button'; b.className = 'pin' + (stay ? ' stay' : '');
      b.setAttribute('aria-label', stay ? 'Accommodatie: ' + T.bedName[id] : name); b.innerHTML = '<span><em></em></span>'; b.lastChild.append(name);
      const ph = stay ? null : PH(id)[0]; if (ph) b.querySelector('em').style.backgroundImage = `url("${thumb(ph.file)}")`; else b.querySelector('em').remove();
      b.onclick = (e) => { e.stopPropagation(); stop(); onPin(id, i, stay); };
      b.onpointerenter = b.onfocus = () => { b.classList.add('hot'); pins.forEach((p) => { if (p.el === b) p.b = 0; }); kick(); }; b.onpointerleave = b.onblur = () => { b.classList.remove('hot'); pins.forEach((p) => { if (p.el === b) p.b = 0; }); kick(); };
      const [x, z] = xz([p.lng, p.lat]); lab.append(b); pins.push({id, i, stay, name, el:b, v:new T3.Vector3(x, high(x, z) + .01, z)});
    };
    if (days.length) pin('tashkent1', 0, true);
    days.forEach((d, i) => { d.stops.forEach((s) => pin(s, i)); pin(d.bed, i, true); });
    mark(active);
  }
  function redraw() { if (ok) draw(); }
  function mark(i) {
    active = i; const aan = i >= 0 && days[i] ? lijnen.get(days[i].r) : null, begin = i > 0 ? days[i-1].bed : i === 0 ? 'tashkent1' : null;
    tubes.forEach((t) => { const on = i < 0 || t === aan; t.m.material.uniforms.c.value.set(on ? 0xffffff : 0xa9e2ec); t.m.renderOrder = on ? 5 : 3; t.door.renderOrder = 2; t.door.visible = on; });
    const namen = []; pins.forEach((p) => {
      p.open = i < 0 || p.i === i || (p.stay && p.id === begin) || (p.stay && days[i] && p.id === days[i].bed);
      if (p.open && namen.some((q) => p.stay && q.name === p.name && q.v.distanceTo(p.v) < .3)) p.open = false; if (p.open) namen.push(p);
      p.kaal = i < 0 && !p.stay; p.el.classList.toggle('open', !!p.open); p.el.classList.toggle('kaal', p.kaal); p.el.classList.toggle('off', i >= 0 && !p.open); p.b = 0; p.o = null;
    }); kick();
  }

  // camera
  const oog = (o) => { cam.position.set(o.x + Math.sin(o.t) * Math.cos(o.p) * o.d, Math.sin(o.p) * o.d, o.z + Math.cos(o.t) * Math.cos(o.p) * o.d); cam.lookAt(o.x, .15, o.z); cam.updateMatrixWorld(); };
  function pas(pts, t, p, min, max) { // zoek de afstand en het midden waarbij alles netjes in beeld valt
    const w = el.clientWidth, h = el.clientHeight, P = small.matches ? [64, 34, 74, 34] : [96, 60, 110, 60], v = new T3.Vector3(), o = {t, p, d:12, x:0, z:0}; let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
    pts.forEach((q) => { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[2]); e = Math.max(e, q[2]); }); o.x = (a + b) / 2; o.z = (c + e) / 2;
    for (let k = 0; k < 14; k++) {
      oog(o); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pts.forEach((q) => { v.set(q[0], q[1], q[2]).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      const s = 2 * o.d * Math.tan(Math.PI / 12) / h, mx = ((x0 + x1) / 2 - (P[3] + w - P[1]) / 2) * s, my = ((y0 + y1) / 2 - (P[0] + h - P[2]) / 2) * s / Math.sin(p);
      o.x += (mx * Math.cos(t) + my * Math.sin(t)) * .8; o.z += (-mx * Math.sin(t) + my * Math.cos(t)) * .8;
      o.d = cl(o.d * Math.pow(Math.max((x1 - x0) / (w - P[1] - P[3]), (y1 - y0) / (h - P[0] - P[2])), .8), min, max);
    }
    return o;
  }
  const naar = (o) => { V.t = ((V.t - o.t + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI + o.t; Object.assign(to, o); if (calm.matches) Object.assign(V, to); kick(); };
  function all() { if (!ok) { want = -1; return; } stop(); mark(-1); naar(pas(tubes.flatMap((t) => t.q.map((p) => [p.x, p.y, p.z])), .02, el.clientWidth < el.clientHeight * 1.15 ? 1.05 : .9, 3, 40)); }
  function day(i) {
    if (!ok) { want = i; return; } if (!days[i] || !ROUTES[days[i].r]) return; stop(); mark(i);
    const pts = lijn(days[i].r).q.map((p) => [p.x, p.y, p.z]); pins.forEach((p) => p.open && pts.push([p.v.x, p.v.y, p.v.z]));
    naar(pas(pts, [.1,-.25,.2,-.15,.2,-.1,.15,-.1][i] || 0, .88, 3, 14));
  }
  function focus(id, stay) {
    if (!ok) return; const p = pins.find((q) => q.id === id && !!q.stay === !!stay); if (!p) return; stop();
    const o = {t:to.t + .35, p:.8, d:2.2}, s = 2 * o.d * Math.tan(Math.PI / 12) / el.clientHeight, dx = small.matches ? 0 : 120, dy = small.matches ? -60 : 40;
    o.x = p.v.x - (Math.cos(o.t) * dx + Math.sin(o.t) * dy) * s; o.z = p.v.z + (Math.sin(o.t) * dx - Math.cos(o.t) * dy) * s; naar(o);
  }
  function fly(i, done) {
    if (!ok || !days[i] || !ROUTES[days[i].r]) return; day(i); if (calm.matches) return done && done();
    const q = lijn(days[i].r).q, cum = [0]; for (let k = 1; k < q.length; k++) cum.push(cum[k-1] + Math.hypot(q[k].x - q[k-1].x, q[k].z - q[k-1].z));
    const L = cum[cum.length-1], ms = cl(L * 7000, 9000, 26000), at = (d) => { d = cl(d, 0, L); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; cum[m] <= d ? lo = m : hi = m; } return q[lo].clone().lerp(q[hi], (d - cum[lo]) / (cum[hi] - cum[lo] || 1)); };
    const hoek = (d) => { const a = at(d), b = at(d + .3); return Math.atan2(a.x - b.x, a.z - b.z); };
    dot = {v:at(0), el:document.createElement('div')}; dot.el.className = 'car-dot'; lab.append(dot.el); fly.done = done;
    let t = hoek(0), s0 = 0, vorig = 0; naar({t, p:.7, d:2.2, x:dot.v.x, z:dot.v.z});
    flyRaf = requestAnimationFrame(function stap(nu) {
      s0 = s0 || nu + 1400; const d = cl((nu - s0) / ms) * L, dt = Math.min(100, nu - (vorig || nu - 16)); vorig = nu;
      if (d < L - .3) t += ((hoek(d) - t + 3 * Math.PI) % (2 * Math.PI) - Math.PI) * (1 - Math.exp(-dt / 900));
      dot.v.copy(at(d)); Object.assign(to, {t, x:dot.v.x, z:dot.v.z}); kick();
      if (nu - s0 >= ms) return stop(); flyRaf = requestAnimationFrame(stap);
    });
  }
  function stop() { cancelAnimationFrame(flyRaf); flyRaf = 0; if (dot) { dot.el.remove(); dot = null; } const f = fly.done; fly.done = null; f && f(); }

  // foto's en namen rond hun plek verdelen zonder overlap; een plek die nog vrij is blijft staan
  const HOEK = [-90,-60,-120,-35,-145,-10,-170,20,160,50,130,90].map((a) => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
  function indeling(w, h) {
    const v = new T3.Vector3(), klein = small.matches; oog(to);
    const vol = [[w - 34, klein ? 76 : 80, 62, 146], [klein ? 110 : 130, h - 34, klein ? 220 : 260, 66]];
    pins.forEach((p) => { v.copy(p.v).project(cam); p.x = (v.x + 1) / 2 * w; p.y = (1 - v.y) / 2 * h; p.toon = p.open || p.el.classList.contains('hot'); if (p.toon) vol.push([p.x, p.y, 16, 16]); });
    const vrij = (p, o, streng) => { const x = p.x + o[0], y = p.y + o[1]; if (streng && (x - p.b / 2 < 4 || x + p.b / 2 > w - 4 || y - p.h / 2 < 4 || y + p.h / 2 > h - 4)) return false; return !vol.some((q) => Math.abs(q[0] - x) < (q[2] + p.b) / 2 + 3 && Math.abs(q[1] - y) < (q[3] + p.h) / 2 + 3); };
    const klaar = (p, o) => { p.o = o; vol.push([p.x + o[0], p.y + o[1], p.b, p.h]); }, zoek = [];
    pins.filter((p) => p.toon).sort((a, b) => b.stay - a.stay || a.y - b.y).forEach((p) => {
      if (!p.b) { p.b = p.el.lastChild.offsetWidth; p.h = p.el.lastChild.offsetHeight; }
      p.in = p.x > 0 && p.x < w && p.y > 0 && p.y < h; if (p.o && vrij(p, p.o, p.in)) klaar(p, p.o); else zoek.push(p);
    });
    zoek.forEach((p) => {
      for (let beurt = 0; p.in && beurt < 2; beurt++) {
        for (let r = 14; r < 300; r += 10) for (const [a, b] of HOEK) { const o = [Math.round(a * (r + p.b / 2 * Math.abs(a))), Math.round(b * (r + p.h / 2))]; if (vrij(p, o, true)) return klaar(p, o); }
        if (beurt || p.stay || !p.el.querySelector("em")) break; p.el.classList.add("kaal"); p.b = p.el.lastChild.offsetWidth; p.h = p.el.lastChild.offsetHeight; // te vol: alleen de foto
      }
      klaar(p, [0, -p.h / 2 - 16]);
    });
  }

  // tekenen, alleen als er iets verandert
  function kick() { if (ok && !raf) raf = requestAnimationFrame(beeld); }
  function beeld(nu) {
    raf = 0; const dt = last ? Math.min(250, nu - last) : 16, f = 1 - Math.exp(-dt / (flyRaf ? 260 : 170)); last = nu; let bezig = false;
    for (const k in V) { const e = to[k] - V[k]; if (Math.abs(e) > .0008) { V[k] += e * f; bezig = true; } else V[k] = to[k]; }
    teken(); if (bezig) kick(); else last = 0;
  }
  function teken() {
    const w = el.clientWidth, h = el.clientHeight, v = new T3.Vector3(); oog(V); R.render(S, cam);
    const op = (p) => { v.copy(p).project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
    indeling(w, h); oog(V); let d = '';
    pins.forEach((p) => {
      const [x, y] = op(p.v); p.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      if (p.toon) { p.el.style.setProperty('--x', p.o[0] + 'px'); p.el.style.setProperty('--y', p.o[1] + 'px'); d += `M${x.toFixed(1)} ${y.toFixed(1)}l${p.o[0]} ${p.o[1]}`; }
    });
    draad.setAttribute('d', d);
    if (dot) { const [x, y] = op(dot.v); dot.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
  }
  let ow = 0;
  function maat() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); rad.value = Math.tan(Math.PI / 12) * 2 * (small.matches ? 1.8 : 2.2) / h;
    if (ok && ow !== w && !flyRaf) { active < 0 ? all() : day(active); Object.assign(V, to); } ow = w; if (ok) { cancelAnimationFrame(raf); raf = 0; teken(); kick(); }
  }

  function knoppen() {
    const d = document.createElement('div'); d.className = 'map-zoom';
    [['Inzoomen','M5 12h14M12 5v14',() => { to.d = cl(to.d * .7, 1.2, 40); }],['Uitzoomen','M5 12h14',() => { to.d = cl(to.d / .7, 1.2, 40); }],['Draai naar het noorden','M12 4l5 15-5-4-5 4z',() => { to.t = Math.round(to.t / 2 / Math.PI) * 2 * Math.PI; }]].forEach(([n, p, f]) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', n); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`; b.onclick = () => { stop(); f(); kick(); }; d.append(b); });
    el.insertAdjacentHTML("beforeend", `<a class="map-bron" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap, Mapzen, geoBoundaries</a>`);
    el.append(d);
  }
  function bediening() {
    const P = new Map(); let knijp = 0, mid = null;
    const schuif = (dx, dy) => { const s = 2 * V.d * Math.tan(Math.PI / 12) / el.clientHeight; dy /= Math.sin(V.p); to.x = cl(to.x - (dx * Math.cos(V.t) + dy * Math.sin(V.t)) * s, -5, 5); to.z = cl(to.z + (dx * Math.sin(V.t) - dy * Math.cos(V.t)) * s, -3.3, 3.3); V.x = to.x; V.z = to.z; };
    cv.onpointerdown = (e) => { stop(); if (!P.size) Object.assign(to, V); P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); knijp = 0; };
    cv.onpointermove = (e) => {
      const o = P.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) { if (e.shiftKey || e.buttons === 2) schuif(dx, dy); else { V.t = to.t -= dx * .006; V.p = to.p = cl(to.p + dy * .005, .35, 1.5); } }
      else { const [a, b] = [...P.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (knijp) { V.d = to.d = cl(to.d * knijp / q, 1.2, 40); schuif(m[0] - mid[0], m[1] - mid[1]); } knijp = q; mid = m; }
      kick();
    };
    cv.onpointerup = cv.onpointercancel = (e) => { P.delete(e.pointerId); knijp = 0; }; cv.oncontextmenu = (e) => e.preventDefault();
    cv.addEventListener('wheel', (e) => { e.preventDefault(); stop(); to.d = cl(to.d * Math.exp(cl(e.deltaY * (e.deltaMode ? 30 : 1), -200, 200) * .0012), 1.2, 40); kick(); }, {passive:false});
    cv.addEventListener('webglcontextrestored', () => setTimeout(kick, 50));
  }
  return {init, set, redraw, day, all, fly, focus, stop, get active() { return active; }, get flying() { return !!flyRaf; }, get view() { return {...V}; }, teken};
})();
