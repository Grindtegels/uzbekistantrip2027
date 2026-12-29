// Oezbeekse volksmuziek. Staat standaard uit; alleen het knopje zet hem aan.
(() => {
  const b = document.getElementById('snd'), a = new Audio(); let liep = false;
  a.preload = 'none'; a.src = 'audio/muziek.mp3'; a.loop = true; a.volume = .5;
  const toon = () => b.setAttribute('aria-pressed', String(!a.paused)), speel = () => a.play().catch(() => {});
  a.addEventListener('play', toon); a.addEventListener('pause', toon);
  b.addEventListener('click', () => { a.paused ? speel() : a.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { liep = !a.paused; a.pause(); } else if (liep) speel(); });
  a.addEventListener('timeupdate', () => { const t = a.currentTime; if (t >= 153) a.currentTime = 0; a.volume = t < 153 ? .5 * Math.min(1, Math.max(0, (153 - t) / 4)) : .5; });
  window.MUZIEK = a;
})();
