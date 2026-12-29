// Balkjes in het logo volgen de muziek (window.MUZIEK). Elke balk is een eigen toongebied.
(() => {
  const uz = document.querySelector('.top .uz');
  if (!uz || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  // file:// levert stilte via MediaElementSource: dan blijft de gewone beweging lopen
  if (location.protocol === 'file:' || matchMedia('(pointer:coarse)').matches) return; // telefoon: gewone audio, anders dempt de stilteknop de muziek
  const balk = [...uz.querySelectorAll('.lijn l-o')], n = balk.length;
  const hi = Array(n).fill(90), lo = Array(n).fill(8), sm = Array(n).fill(.12);
  let ctx, an, buf, bron, loopt = false;
  const sluit = a => {
    if (bron || ctx.state !== 'running') return;
    an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .5;
    buf = new Uint8Array(an.frequencyBinCount);
    bron = ctx.createMediaElementSource(a); bron.connect(an); an.connect(ctx.destination);
  };
  const tik = a => {
    if (a.paused || !bron) { loopt = false; uz.classList.remove('klank'); return; }
    an.getByteFrequencyData(buf);
    const hz = ctx.sampleRate / 2048;
    balk.forEach((b, i) => {
      // 90 tot 2400 Hz, gelijke stappen op het gehoor
      const van = Math.floor(90 * Math.pow(26.7, i / n) / hz), tot = Math.max(van + 1, Math.ceil(90 * Math.pow(26.7, (i + 1) / n) / hz));
      let s = 0; for (let k = van; k < tot; k++) s += buf[k]; s /= tot - van;
      hi[i] += (s - hi[i]) * .04; lo[i] += (Math.abs(s - hi[i]) - lo[i]) * .04;
      const v = s < 4 ? 0 : Math.min(1, Math.max(0, .5 + (s - hi[i]) / Math.max(6, lo[i] * 3)));
      sm[i] += (.12 + v * .88 - sm[i]) * .35;
      b.style.setProperty('--m', sm[i].toFixed(3));
    });
    uz.classList.add('klank');
    requestAnimationFrame(() => tik(a));
  };
  const start = async a => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!ctx) { ctx = new AC(); ctx.addEventListener('statechange', () => { if (bron && !a.paused && ctx.state !== 'running') ctx.resume().catch(() => {}); }); }
      // pas aansluiten als de context echt loopt, anders zou het geluid wegvallen
      if (ctx.state !== 'running') await ctx.resume();
      sluit(a); if (bron && !loopt && !a.paused) { loopt = true; tik(a); }
    } catch (e) {}
  };
  const koppel = () => { const a = window.MUZIEK; if (!a) return; a.addEventListener('playing', () => start(a)); if (!a.paused && a.readyState > 2) start(a); };
  if (window.MUZIEK) koppel(); else addEventListener('load', koppel);
})();
